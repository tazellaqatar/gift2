package com.tazella.giftcard

import android.annotation.SuppressLint
import android.app.Dialog
import android.content.DialogInterface
import android.net.Uri
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.os.bundleOf
import androidx.fragment.app.FragmentActivity
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.bottomsheet.BottomSheetDialogFragment
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

data class RedeemResult(
    val applied: Boolean,
    val reservationId: String? = null,
    val code: String? = null,
    val appliedAmount: Double? = null,
    val currency: String? = null,
    val remainingToPay: Double? = null,
    val expiresAt: String? = null,
    val errorCode: String? = null,
    val errorMessage: String? = null,
) {
    fun toBundle(): Bundle = bundleOf(
        KEY_APPLIED to applied,
        KEY_RESERVATION_ID to reservationId,
        KEY_CODE to code,
        KEY_APPLIED_AMOUNT to appliedAmount,
        KEY_CURRENCY to currency,
        KEY_REMAINING_TO_PAY to remainingToPay,
        KEY_EXPIRES_AT to expiresAt,
        KEY_ERROR_CODE to errorCode,
        KEY_ERROR_MESSAGE to errorMessage,
    )

    companion object {
        private const val KEY_APPLIED = "applied"
        private const val KEY_RESERVATION_ID = "reservationId"
        private const val KEY_CODE = "code"
        private const val KEY_APPLIED_AMOUNT = "appliedAmount"
        private const val KEY_CURRENCY = "currency"
        private const val KEY_REMAINING_TO_PAY = "remainingToPay"
        private const val KEY_EXPIRES_AT = "expiresAt"
        private const val KEY_ERROR_CODE = "errorCode"
        private const val KEY_ERROR_MESSAGE = "errorMessage"

        internal fun fromBundle(bundle: Bundle): RedeemResult = RedeemResult(
            applied = bundle.getBoolean(KEY_APPLIED, false),
            reservationId = bundle.getString(KEY_RESERVATION_ID),
            code = bundle.getString(KEY_CODE),
            appliedAmount = if (bundle.containsKey(KEY_APPLIED_AMOUNT)) {
                bundle.getDouble(KEY_APPLIED_AMOUNT)
            } else {
                null
            },
            currency = bundle.getString(KEY_CURRENCY),
            remainingToPay = if (bundle.containsKey(KEY_REMAINING_TO_PAY)) {
                bundle.getDouble(KEY_REMAINING_TO_PAY)
            } else {
                null
            },
            expiresAt = bundle.getString(KEY_EXPIRES_AT),
            errorCode = bundle.getString(KEY_ERROR_CODE),
            errorMessage = bundle.getString(KEY_ERROR_MESSAGE),
        )
    }
}

object TazellaGiftCard {
    internal const val TAG = "tazella_redeem"
    internal const val BRIDGE_NAME = "TazellaBridge"

    /** Backwards-compatible overload for callers that already hold an AppCompatActivity. */
    fun openRedeemModal(
        activity: AppCompatActivity,
        apiKey: String,
        orderId: String,
        cartTotal: Double,
        currency: String = "QAR",
        locale: String = "en",
        merchant: String? = null,
        baseUrl: String = "https://giftcards-jade.vercel.app",
        callback: (RedeemResult) -> Unit,
    ) {
        openRedeemModal(
            activity as FragmentActivity,
            apiKey,
            orderId,
            cartTotal,
            currency,
            locale,
            merchant,
            baseUrl,
            callback,
        )
    }

    /**
     * Opens the hosted redeem sheet and delivers exactly one [RedeemResult].
     *
     * The result travels through the FragmentManager, so it still reaches the
     * caller after a configuration change instead of being dropped with the
     * dismissed fragment.
     */
    fun openRedeemModal(
        activity: FragmentActivity,
        apiKey: String,
        orderId: String,
        cartTotal: Double,
        currency: String = "QAR",
        locale: String = "en",
        merchant: String? = null,
        baseUrl: String = "https://giftcards-jade.vercel.app",
        callback: (RedeemResult) -> Unit,
    ) {
        val validationError = validate(apiKey, orderId, cartTotal, baseUrl)
        if (validationError != null) {
            callback(
                RedeemResult(
                    applied = false,
                    currency = currency,
                    errorCode = "INVALID_REQUEST",
                    errorMessage = validationError,
                ),
            )
            return
        }

        val fragments = activity.supportFragmentManager
        // A second call while a sheet is open supersedes the first: settle it
        // with BUSY so its caller never waits forever.
        fragments.findFragmentByTag(TAG)?.let { existing ->
            if (existing is RedeemSheet) {
                existing.finishForCaller(
                    RedeemResult(
                        applied = false,
                        currency = currency,
                        errorCode = "BUSY",
                        errorMessage = "Modal is already open.",
                    ),
                )
            }
        }

        val requestKey = "com.tazella.giftcard.RESULT.${UUID.randomUUID()}"
        fragments.setFragmentResultListener(requestKey, activity) { _, bundle ->
            callback(RedeemResult.fromBundle(bundle))
        }

        RedeemSheet.newInstance(
            requestKey = requestKey,
            url = buildUrl(baseUrl, apiKey, orderId, cartTotal, currency, locale, merchant),
            currency = currency,
        ).show(fragments, TAG)
    }

    private fun validate(apiKey: String, orderId: String, cartTotal: Double, baseUrl: String): String? =
        when {
            !apiKey.trim().startsWith("pk_") ->
                "apiKey must be a Tazella publishable key (pk_live_… or pk_sandbox_…)."
            orderId.isBlank() -> "orderId is required."
            cartTotal.isNaN() || cartTotal.isInfinite() || cartTotal < 0 ->
                "cartTotal must be a non-negative, finite amount."
            !baseUrl.trim().startsWith("https://") -> "baseUrl must use https."
            else -> null
        }

    private fun buildUrl(
        baseUrl: String,
        apiKey: String,
        orderId: String,
        cartTotal: Double,
        currency: String,
        locale: String,
        merchant: String?,
    ): String {
        val base = baseUrl.trim().trimEnd('/')
        return Uri.parse("$base/redeem").buildUpon()
            .appendQueryParameter("key", apiKey.trim())
            .appendQueryParameter("order_id", orderId.trim())
            .appendQueryParameter("cart_total", String.format(java.util.Locale.US, "%.2f", cartTotal))
            .appendQueryParameter("currency", currency.trim().ifEmpty { "QAR" }.uppercase())
            .appendQueryParameter("locale", if (locale.trim().equals("ar", ignoreCase = true)) "ar" else "en")
            .apply { if (!merchant.isNullOrBlank()) appendQueryParameter("merchant", merchant.trim()) }
            .build()
            .toString()
    }
}

class RedeemSheet : BottomSheetDialogFragment() {
    private var url: String = "about:blank"
    private var requestKey: String? = null
    private var currency: String? = null
    private var webView: WebView? = null
    private val settled = AtomicBoolean(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val args = requireArguments()
        url = args.getString(ARG_URL) ?: "about:blank"
        requestKey = args.getString(ARG_REQUEST_KEY)
        currency = args.getString(ARG_CURRENCY)
        if (savedInstanceState?.getBoolean(ARG_SETTLED) == true) settled.set(true)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putBoolean(ARG_SETTLED, settled.get())
    }

    override fun onCreateDialog(savedInstanceState: Bundle?): Dialog =
        BottomSheetDialog(requireContext(), theme)

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?,
    ): View {
        val view = WebView(requireContext())
        view.layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT,
        )
        view.settings.javaScriptEnabled = true
        view.settings.domStorageEnabled = true
        view.webViewClient = object : WebViewClient() {
            override fun onReceivedError(
                view: WebView,
                request: WebResourceRequest,
                error: WebResourceError,
            ) {
                if (request.isForMainFrame) {
                    finish(
                        RedeemResult(
                            applied = false,
                            currency = currency,
                            errorCode = "PLATFORM_UNAVAILABLE",
                            errorMessage = "The gift card page could not be loaded.",
                        ),
                    )
                }
            }
        }
        view.webChromeClient = WebChromeClient()
        view.addJavascriptInterface(TazellaBridge(), TazellaGiftCard.BRIDGE_NAME)
        view.addJavascriptInterface(TazellaBridge(), "TazellaGiftCard")
        view.loadUrl(url)
        webView = view
        return view
    }

    override fun onDestroyView() {
        webView?.let { view ->
            view.stopLoading()
            view.removeJavascriptInterface(TazellaGiftCard.BRIDGE_NAME)
            view.removeJavascriptInterface("TazellaGiftCard")
            view.webViewClient = WebViewClient()
            (view.parent as? ViewGroup)?.removeView(view)
            view.destroy()
        }
        webView = null
        super.onDestroyView()
    }

    /** Back press or swipe-down dismissal. */
    override fun onCancel(dialog: DialogInterface) {
        finish(
            RedeemResult(
                applied = false,
                currency = currency,
                errorCode = "CANCELLED",
                errorMessage = "Cancelled.",
            ),
        )
        super.onCancel(dialog)
    }

    internal fun finishForCaller(result: RedeemResult) {
        finish(result)
    }

    private fun finish(result: RedeemResult) {
        if (settled.getAndSet(true)) return
        val key = requestKey
        if (key != null) {
            parentFragmentManager.setFragmentResult(key, result.toBundle())
        }
        if (dialog?.isShowing == true) {
            dismissAllowingStateLoss()
        }
    }

    inner class TazellaBridge {
        @JavascriptInterface
        fun postMessage(json: String) {
            val payload = runCatching { JSONObject(json) }.getOrNull() ?: return
            val event = payload.optString("event")
            val data = payload.optJSONObject("data") ?: JSONObject()

            val result = when (event) {
                "GIFT_CARD_APPLIED" -> RedeemResult(
                    applied = true,
                    reservationId = data.optString("reservationId", null),
                    code = data.optString("code", null),
                    appliedAmount = if (data.has("appliedAmount")) data.optDouble("appliedAmount") else null,
                    currency = data.optString("currency", null),
                    remainingToPay = if (data.has("remainingToPay")) data.optDouble("remainingToPay") else null,
                    expiresAt = data.optString("expiresAt", null),
                )

                "GIFT_CARD_FAILED" -> RedeemResult(
                    applied = false,
                    currency = currency,
                    errorCode = data.optString("code", "FAILED"),
                    errorMessage = data.optString("message", "Gift card failed."),
                )

                "GIFT_CARD_CANCELLED" -> RedeemResult(
                    applied = false,
                    currency = currency,
                    errorCode = "CANCELLED",
                    errorMessage = "Cancelled.",
                )

                else -> return
            }

            activity?.runOnUiThread { finish(result) }
        }
    }

    companion object {
        private const val ARG_URL = "url"
        private const val ARG_REQUEST_KEY = "request_key"
        private const val ARG_CURRENCY = "currency"
        private const val ARG_SETTLED = "settled"

        fun newInstance(requestKey: String, url: String, currency: String = "QAR"): RedeemSheet =
            RedeemSheet().apply {
                arguments = bundleOf(
                    ARG_URL to url,
                    ARG_REQUEST_KEY to requestKey,
                    ARG_CURRENCY to currency,
                )
            }
    }
}
