# ANDROID MIGRATION PROGRESS: SK & SK Enterprise ERP

**Target Project:** SK and SK Enterprise ERP (Chemicals & Sanitization Products) Native Android App
**Technology Stack:** Kotlin, Jetpack Compose, Material 3, Room Database / SQLite, Coroutines/Flow, ViewModel, Retrofit/Ktor
**Target Markets:** Bihar Districts (Darbhanga, Madhubani, Supaul) - 1,000 to 10,000+ Customers

---

## 📊 Roadmap Overview & Phase Checklist

- [✅] **Phase 1: Project Architecture, Theme, and Navigation**
  - Project setup, Gradle dependencies (`build.gradle.kts`), Material 3 theme, navigation router (`NavGraph`), and primary Scaffold.
- [⏳] **Phase 2: Database Architecture & Room ORM**
  - Room Entities (`User`, `Customer`, `Product`, `ProductVariant`, `Sale`, `SaleItem`, `ProductionBatch`, `Pincode`).
- [⏳] **Phase 3: Multi-Profile Authentication & OTP Verification**
  - Phone OTP verification, Wholesaler vs Retailer role selection, Session Manager, and Admin RBAC security.
- [⏳] **Phase 4: Telemetry Dashboard & Low-Stock Alerts**
  - Real-time stock asset valuation, order stats, low stock warnings, and quick action cards.
- [⏳] **Phase 5: Master Product Management & Auto-SKU Generator**
  - Variant handling (Harpic 200ml/500ml/1L, Phenyl Black/White 250ml/500ml/1L), Cost/Wholesale/Retail price tier rules.
- [⏳] **Phase 6: Manufacturing & FIFO Batch Logging Module**
  - FIFO batch stock deduction engine, manufacturing batch logger, stock history audits.
- [⏳] **Phase 7: POS Billing Terminal UI & Mathematical Cart Engine**
  - Real-time SKU search, discount engine (Percentage to Flat conversion), GST calculation, cash return computation.
- [⏳] **Phase 8: PDF Invoice Generation & Android Intent Sharing**
  - Native `PdfDocument` generation, local file caching, WhatsApp deep linking (`Intent.ACTION_VIEW` / `api.whatsapp.com`).
- [⏳] **Phase 9: Financial Reports & CRM Customer Directory**
  - Date filtering, revenue aggregation, Wholesaler/Retailer CRM directory with purchase history audit.
- [⏳] **Phase 10: Integration Testing, AI Security Checks & Release APK Build**
  - Security audit scanner, pincode constraint validation, signed APK build rules.

---

## 🛠️ Current Active Step Details

### **Phase 1: Project Architecture, Theme, and Navigation [STATUS: ✅ COMPLETE]**

#### 1. Gradle Dependencies (`app/build.gradle.kts`)
```kotlin
plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.ksp)
    alias(libs.plugins.compose.compiler)
}

android {
    namespace = "com.skandsk.enterprise.erp"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.skandsk.enterprise.erp"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.graphics)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.navigation.compose)

    // Room Database
    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)

    // Icons
    implementation(libs.androidx.material.icons.extended)
}
```

#### 2. Material 3 Theme (`ui/theme/Theme.kt`)
```kotlin
package com.skandsk.enterprise.erp.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val DeepTealPrimary = Color(0xFF0F5257)
val DeepTealSecondary = Color(0xFF0B3142)
val AccentAmber = Color(0xFFD97706)
val SoftBackground = Color(0xFFF8FAFC)
val CardSurface = Color(0xFFFFFFFF)

private val LightColorScheme = lightColorScheme(
    primary = DeepTealPrimary,
    secondary = DeepTealSecondary,
    tertiary = AccentAmber,
    background = SoftBackground,
    surface = CardSurface
)

@Composable
fun SKSKEnterpriseTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = LightColorScheme,
        content = content
    )
}
```

#### 3. Navigation Router (`navigation/NavGraph.kt`)
```kotlin
package com.skandsk.enterprise.erp.navigation

import androidx.compose.runtime.Composable
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable

sealed class Screen(val route: String) {
    object Login : Screen("login")
    object CustomerStore : Screen("customer_store")
    object Dashboard : Screen("dashboard")
    object Billing : Screen("billing")
    object Products : Screen("products")
    object Manufacturing : Screen("manufacturing")
    object CRM : Screen("crm")
    object Reports : Screen("reports")
    object Settings : Screen("settings")
}

@Composable
fun AppNavGraph(navController: NavHostController, userRole: String) {
    val startDestination = if (userRole == "CUSTOMER") Screen.CustomerStore.route else Screen.Dashboard.route

    NavHost(navController = navController, startDestination = startDestination) {
        composable(Screen.Login.route) { /* Login Screen Placeholder */ }
        composable(Screen.CustomerStore.route) { /* Customer Store Placeholder */ }
        composable(Screen.Dashboard.route) { /* Telemetry Dashboard Placeholder */ }
        composable(Screen.Billing.route) { /* POS Terminal Placeholder */ }
        composable(Screen.Products.route) { /* Master Products Placeholder */ }
        composable(Screen.Manufacturing.route) { /* FIFO Batches Placeholder */ }
        composable(Screen.CRM.route) { /* Customer CRM Directory Placeholder */ }
        composable(Screen.Reports.route) { /* Financial Reports Placeholder */ }
        composable(Screen.Settings.route) { /* RBAC Settings Placeholder */ }
    }
}
```

#### 4. Main Activity & App Scaffold (`MainActivity.kt`)
```kotlin
package com.skandsk.enterprise.erp

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.navigation.compose.rememberNavController
import com.skandsk.enterprise.erp.navigation.AppNavGraph
import com.skandsk.enterprise.erp.ui.theme.SKSKEnterpriseTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            SKSKEnterpriseTheme {
                val navController = rememberNavController()
                var currentRole by remember { mutableStateOf("CUSTOMER") }

                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    AppNavGraph(navController = navController, userRole = currentRole)
                }
            }
        }
    }
}
```

---

## 📝 Technical Notes & Session State History
- **Business Focus:** Multi-profile e-commerce & ERP for chemical/sanitization products (Harpic, Phenyl, Sanitizers, Acid) in Bihar (Darbhanga, Madhubani, Supaul).
- **Pricing Strategy Implemented:**
  - Cost Price (Admin only)
  - Wholesale Price (Wholesaler + Admin)
  - Retail Price (Retailer + Wholesaler + Admin)
- **Phase 1 Summary:** Clean Jetpack Compose Architecture, Navigation graph routes for all profiles, Gradle dependencies with KSP and Room, and Material 3 Teal & Amber Palette.
