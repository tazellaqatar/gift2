Pod::Spec.new do |s|
  s.name             = 'TazellaGiftCardSDK'
  s.version          = '0.1.0'
  s.summary          = 'Tazella gift-card redeem modal for iOS'
  s.homepage         = 'https://giftcards-jade.vercel.app'
  s.license          = { :type => 'MIT', :file => 'LICENSE' }
  s.author           = { 'Tazella' => 'dev@tazella.com.qa' }
  s.source           = { :git => 'https://github.com/tazellaqatar/gift2.git', :tag => s.version.to_s }
  s.ios.deployment_target = '15.0'
  s.swift_version = '5.9'
  s.source_files = 'Sources/TazellaGiftCardSDK/**/*.{swift}'
  s.frameworks = 'UIKit', 'WebKit'
end
