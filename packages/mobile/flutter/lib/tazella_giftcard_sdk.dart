import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

const String defaultBaseUrl = 'https://giftcards-jade.vercel.app';
const String _bridgeName = 'TazellaBridge';

/// Result of one hosted Tazella gift-card session.
///
/// [applied] is true only when the card was checked and reserved. No money
/// moves until the merchant backend confirms the order with its secret key.
class RedeemResult {
  const RedeemResult({
    required this.applied,
    this.reservationId,
    this.code,
    this.appliedAmount,
    this.currency,
    this.remainingToPay,
    this.expiresAt,
    this.errorCode,
    this.errorMessage,
    this.cancelled = false,
  });

  final bool applied;
  final String? reservationId;
  final String? code;
  final double? appliedAmount;
  final String? currency;
  final double? remainingToPay;
  final String? expiresAt;
  final String? errorCode;
  final String? errorMessage;
  final bool cancelled;

  factory RedeemResult.fromApplied(
    Map<String, dynamic> data,
    String fallbackCurrency,
  ) {
    return RedeemResult(
      applied: true,
      reservationId: _asString(data['reservationId']),
      code: _asString(data['code']),
      appliedAmount: _asDouble(data['appliedAmount']),
      currency: _asString(data['currency']) ?? fallbackCurrency,
      remainingToPay: _asDouble(data['remainingToPay']),
      expiresAt: _asString(data['expiresAt']),
    );
  }

  factory RedeemResult.fromFailure(
    Map<String, dynamic> data,
    String fallbackCurrency,
  ) {
    return RedeemResult(
      applied: false,
      currency: fallbackCurrency,
      errorCode: _asString(data['code']) ?? 'GIFT_CARD_FAILED',
      errorMessage:
          _asString(data['message']) ?? 'The gift card could not be applied.',
    );
  }

  factory RedeemResult.cancelledResult({String? currency}) {
    return RedeemResult(applied: false, currency: currency, cancelled: true);
  }

  @override
  String toString() {
    if (cancelled) return 'RedeemResult(cancelled)';
    if (applied) {
      return 'RedeemResult(applied: $appliedAmount $currency, '
          'remaining: $remainingToPay)';
    }
    return 'RedeemResult(failed: $errorCode)';
  }
}

String _normalizeBaseUrl(String raw) {
  final value = raw.trim();
  final parsed = Uri.tryParse(value);
  if (parsed == null || parsed.scheme != 'https' || parsed.host.isEmpty) {
    throw ArgumentError(
      'baseUrl must be an https origin, e.g. $defaultBaseUrl.',
    );
  }
  return value.endsWith('/') ? value.substring(0, value.length - 1) : value;
}

/// Entry point for the hosted Tazella gift-card redeem sheet.
class TazellaGiftCard {
  TazellaGiftCard._();

  /// Opens the hosted redeem page in a bottom sheet and resolves on APPLIED,
  /// FAILED, CANCELLED, back-button dismissal or a main-frame load error.
  ///
  /// [baseUrl] is the Tazella deployment that serves `/redeem`. Override it for
  /// a white-labelled or on-premise host; it must be an `https` origin.
  static Future<RedeemResult> openRedeemModal({
    required BuildContext context,
    required String apiKey,
    required String orderId,
    required double cartTotal,
    String currency = 'QAR',
    String locale = 'en',
    String? merchant,
    String baseUrl = defaultBaseUrl,
  }) async {
    final base = _normalizeBaseUrl(baseUrl);
    final key = apiKey.trim();
    if (!key.startsWith('pk_')) {
      throw ArgumentError(
        'apiKey must be a Tazella publishable key (pk_live_… or pk_sandbox_…).',
      );
    }
    final order = orderId.trim();
    if (order.isEmpty) {
      throw ArgumentError('orderId is required.');
    }
    if (!cartTotal.isFinite || cartTotal < 0) {
      throw ArgumentError('cartTotal must be a non-negative, finite amount.');
    }

    final normalizedCurrency =
        currency.trim().isEmpty ? 'QAR' : currency.trim().toUpperCase();
    final normalizedLocale =
        locale.trim().toLowerCase() == 'ar' ? 'ar' : 'en';
    final cleanMerchant = merchant?.trim();
    final uri = Uri.parse('$base/redeem').replace(
      queryParameters: <String, String>{
        'key': key,
        'order_id': order,
        'cart_total': cartTotal.toStringAsFixed(2),
        'currency': normalizedCurrency,
        'locale': normalizedLocale,
        if (cleanMerchant != null && cleanMerchant.isNotEmpty)
          'merchant': cleanMerchant,
      },
    );

    final result = await showModalBottomSheet<RedeemResult>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      isDismissible: true,
      enableDrag: true,
      backgroundColor: Colors.transparent,
      builder: (_) => FractionallySizedBox(
        heightFactor: 0.92,
        child: ClipRRect(
          borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
          child: Material(
            color: Theme.of(context).colorScheme.surface,
            child: _RedeemSheet(uri: uri, currency: normalizedCurrency),
          ),
        ),
      ),
    );

    return result ?? RedeemResult.cancelledResult(currency: normalizedCurrency);
  }
}

class _RedeemSheet extends StatefulWidget {
  const _RedeemSheet({required this.uri, required this.currency});

  final Uri uri;
  final String currency;

  @override
  State<_RedeemSheet> createState() => _RedeemSheetState();
}

class _RedeemSheetState extends State<_RedeemSheet> {
  late final WebViewController _controller;
  bool _loading = true;
  bool _settled = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFFFFFFFF))
      ..addJavaScriptChannel(
        _bridgeName,
        onMessageReceived: (message) => _handleBridgeMessage(message.message),
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (_) {
            if (mounted) setState(() => _loading = false);
          },
          onWebResourceError: (error) {
            if (error.isForMainFrame == true) {
              _finish(
                RedeemResult(
                  applied: false,
                  currency: widget.currency,
                  errorCode: 'NETWORK_ERROR',
                  errorMessage: 'The gift card page could not be loaded.',
                ),
              );
            }
          },
        ),
      )
      ..loadRequest(widget.uri);
  }

  void _handleBridgeMessage(String raw) {
    if (_settled || raw.trim().isEmpty) return;

    final Object? decoded;
    try {
      decoded = jsonDecode(raw);
    } catch (_) {
      return;
    }
    if (decoded is! Map) return;

    final event = decoded['event'];
    final rawData = decoded['data'];
    final data = rawData is Map
        ? Map<String, dynamic>.from(rawData)
        : <String, dynamic>{};

    if (event == 'GIFT_CARD_APPLIED') {
      _finish(RedeemResult.fromApplied(data, widget.currency));
    } else if (event == 'GIFT_CARD_FAILED') {
      _finish(RedeemResult.fromFailure(data, widget.currency));
    } else if (event == 'GIFT_CARD_CANCELLED') {
      _finish(RedeemResult.cancelledResult(currency: widget.currency));
    }
  }

  void _finish(RedeemResult result) {
    if (_settled) return;
    _settled = true;
    if (!mounted) return;
    Navigator.of(context).pop(result);
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: <Widget>[
        WebViewWidget(controller: _controller),
        if (_loading) const Center(child: CircularProgressIndicator()),
      ],
    );
  }

  @override
  void dispose() {
    _settled = true;
    // webview_flutter 4.x has no public WebViewController.dispose(); the
    // platform view is torn down with WebViewWidget. Removing the channel
    // stops a late page callback from reaching this disposed State.
    unawaited(
      _controller.removeJavaScriptChannel(_bridgeName).catchError((Object _) {}),
    );
    super.dispose();
  }
}

String? _asString(Object? value) {
  if (value == null) return null;
  final text = value.toString().trim();
  return text.isEmpty ? null : text;
}

double? _asDouble(Object? value) {
  if (value is num) return value.toDouble();
  if (value is String) return double.tryParse(value);
  return null;
}
