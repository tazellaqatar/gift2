import org.jetbrains.kotlin.gradle.tasks.KotlinCompile

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.dokka")
    `maven-publish`
    `signing`
}

group = "com.tazella"
version = "0.1.0"

android {
    namespace = "com.tazella.giftcard"
    compileSdk = 35

    defaultConfig {
        minSdk = 24
        consumerProguardFiles("consumer-rules.pro")
    }

    buildFeatures {
        buildConfig = false
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }

    publishing {
        singleVariant("release") {
            withSourcesJar()
        }
    }
}

dependencies {
    // `api`, not `implementation`: the SDK's public surface exposes these
    // libraries' types (openRedeemModal takes an AppCompatActivity and
    // RedeemSheet extends Material's BottomSheetDialogFragment), so a consumer
    // compiling against this artifact needs them on its own compile classpath.
    api("androidx.appcompat:appcompat:1.7.0")
    api("com.google.android.material:material:1.12.0")
    api("androidx.webkit:webkit:1.12.1")
}

// Maven Central requires a -javadoc.jar alongside every artifact.
tasks.register<Jar>("javadocJar") {
    group = "documentation"
    description = "Dokka HTML output packaged as a javadoc jar for Maven Central."
    archiveClassifier.set("javadoc")
    from(tasks.named("dokkaHtml"))
}

publishing {
    publications {
        create<MavenPublication>("release") {
            artifactId = "giftcard-sdk"

            afterEvaluate {
                from(components["release"])
            }

            artifact(tasks.named("javadocJar"))

            pom {
                name.set("Tazella Gift Cards Android SDK")
                description.set(
                    "Drop-in Android wrapper for the hosted Tazella gift-card redeem sheet.",
                )
                url.set("https://giftcards-jade.vercel.app/plug-in-integrations")
                licenses {
                    license {
                        name.set("MIT License")
                        url.set("https://github.com/tazellaqatar/gift2/blob/main/packages/mobile/android/LICENSE")
                        distribution.set("repo")
                    }
                }
                developers {
                    developer {
                        id.set("tazella")
                        name.set("Tazella")
                        email.set("dev@tazella.com.qa")
                    }
                }
                scm {
                    connection.set("scm:git:https://github.com/tazellaqatar/gift2.git")
                    developerConnection.set("scm:git:ssh://git@github.com/tazellaqatar/gift2.git")
                    url.set("https://github.com/tazellaqatar/gift2")
                    tag.set("v${project.version}")
                }
            }
        }
    }

    repositories {
        // Local staging repo is always available; point centralStagingUrl at Sonatype
        // (or a Central Portal staging endpoint) when publishing for real.
        maven {
            name = "centralStaging"
            url = uri(
                providers.gradleProperty("centralStagingUrl")
                    .getOrElse(
                        layout.buildDirectory
                            .dir("staging-repo")
                            .get()
                            .asFile
                            .toURI()
                            .toString(),
                    ),
            )
            val centralUsername = providers.gradleProperty("centralUsername").orNull
            val centralPassword = providers.gradleProperty("centralPassword").orNull
            if (centralUsername != null && centralPassword != null) {
                credentials {
                    username = centralUsername
                    password = centralPassword
                }
            }
        }
    }
}

signing {
    val signingKey = providers.gradleProperty("signingKey").orNull
        ?: providers.environmentVariable("SIGNING_KEY").orNull
    val signingPassword = providers.gradleProperty("signingPassword").orNull
        ?: providers.environmentVariable("SIGNING_PASSWORD").orNull

    isRequired = signingKey != null
    if (signingKey != null && signingPassword != null) {
        useInMemoryPgpKeys(signingKey, signingPassword)
    }
    sign(publishing.publications)
}
