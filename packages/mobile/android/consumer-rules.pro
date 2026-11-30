# Keep the JS bridge name and annotated method.
-keepclassmembers class com.tazella.giftcard.TazellaGiftCard$TazellaBridge {
    @android.webkit.JavascriptInterface <methods>;
}
