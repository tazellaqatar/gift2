# Keep the JS bridge name and annotated methods. R8 renames inner classes, so
# the rule cannot depend on the exact enclosing class name.
-keepclassmembers class ** {
    @android.webkit.JavascriptInterface <methods>;
}
-keepnames class com.tazella.giftcard.RedeemSheet$TazellaBridge
