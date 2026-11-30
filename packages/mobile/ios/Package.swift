// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "TazellaGiftCardSDK",
    platforms: [
        .iOS(.v15)
    ],
    products: [
        .library(name: "TazellaGiftCardSDK", targets: ["TazellaGiftCardSDK"])
    ],
    targets: [
        .target(name: "TazellaGiftCardSDK")
    ]
)
