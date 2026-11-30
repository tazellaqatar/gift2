package com.tazella.giftcard

import android.annotation.SuppressLint
import android.app.Dialog
import android.net.Uri
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.fragment.app.FragmentActivity
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.bottomsheet.BottomSheetDialogFragment
import org.json.JSONObject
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
)

object TazellaGiftCard {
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
        openRedeemModal(activity as FragmentActivity, apiKey, orderId, cartTotal, currency, locale, merchant, baseUrl, callback)
    }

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
        val url = Uri.parse("$baseUrl/redeem").buildUpon()
            .appendQueryParameter("key", apiKey)
            .appendQueryParameter("order_id", orderId)
            .appendQueryParameter("cart_total", String.format("%.2f", cartTotal))
            .appendQueryParameter("currency", currency)
            .appendQueryParameter("locale", locale)
            .apply { if (!merchant.isNullOrBlank()) appendQueryParameter("merchant", merchant) }
            .build()
            .toString()

        val sheet = RedeemSheet.newInstance(url, callback)
        sheet.show(activity.supportFragmentManager, "tazella_redeem")
    }
}

class RedeemSheet : BottomSheetDialogFragment() {
    private var url: String = "about:blank"
    private var callback: ((RedeemResult) -> Unit)? = null
    private val settled = AtomicBoolean(false)

    override fun onCreateDialog(savedInstanceState: Bundle?): Dialog {
        return BottomSheetDialog(requireContext(), theme)
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?,
    ): View {
        val webView = WebView(requireContext())
        webView.layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT,
        )
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.webViewClient = WebViewClient()
        webView.webChromeClient = WebChromeClient()
        webView.addJavascriptInterface(TazellaBridge(), "TazellaBridge")
        webView.addJavascriptInterface(TazellaBridge(), "TazellaGiftCard")
        webView.loadUrl(url)
        return webView
    }

    override fun onDestroy() {
        finish(
            RedeemResult(
                applied = false,
                errorCode = "CANCELLED",
                errorMessage = "Cancelled.",
            ),
        )
        super.onDestroy()
    }

    private fun finish(result: RedeemResult) {
        if (settled.getAndSet(true)) return
        callback?.invoke(result)
        callback = null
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
                    errorCode = data.optString("code", "FAILED"),
                    errorMessage = data.optString("message", "Gift card failed."),
                )

                "GIFT_CARD_CANCELLED" -> RedeemResult(
                    applied = false,
                    errorCode = "CANCELLED",
                    errorMessage = "Cancelled.",
                )

                else -> return
            }

            activity?.runOnUiThread {
                finish(result)
                dismissAllowingStateLoss()
            }
        }
    }

    companion object {
        fun newInstance(url: String, callback: (RedeemResult) -> Unit): RedeemSheet {
            return RedeemSheet().apply {
                this.url = url
                this.callback = callback
            }
        }
    }
}
