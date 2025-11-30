package com.synergysign.app.presentation

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.synergysign.app.presentation.auth.AuthEvent
import com.synergysign.app.presentation.auth.AuthViewModel
import com.synergysign.app.presentation.auth.LoginScreen
import com.synergysign.app.presentation.auth.SignupScreen
import com.synergysign.app.presentation.dashboard.DashboardScreen
import com.synergysign.app.presentation.dashboard.DashboardViewModel
import com.synergysign.app.presentation.documents.DocumentListScreen
import com.synergysign.app.presentation.documents.DocumentListViewModel
import com.synergysign.app.presentation.theme.SynergySignTheme
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            SynergySignTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    SynergySignApp()
                }
            }
        }
    }
}

sealed class Screen(val route: String) {
    object Login : Screen("login")
    object Signup : Screen("signup")
    object Dashboard : Screen("dashboard")
    object Documents : Screen("documents")
    object DocumentDetail : Screen("document/{documentId}") {
        fun createRoute(documentId: String) = "document/$documentId"
    }
    object Upload : Screen("upload")
}

@Composable
fun SynergySignApp(
    navController: NavHostController = rememberNavController(),
    authViewModel: AuthViewModel = hiltViewModel()
) {
    val authState by authViewModel.state.collectAsState()

    // Determine start destination based on auth state
    val startDestination = if (authState.isAuthenticated) {
        Screen.Dashboard.route
    } else {
        Screen.Login.route
    }

    NavHost(
        navController = navController,
        startDestination = startDestination
    ) {
        // Login Screen
        composable(Screen.Login.route) {
            LoginScreen(
                state = authState,
                onLogin = { email, password ->
                    authViewModel.onEvent(AuthEvent.Login(email, password))
                },
                onNavigateToSignup = {
                    navController.navigate(Screen.Signup.route)
                },
                onClearError = {
                    authViewModel.onEvent(AuthEvent.ClearError)
                }
            )

            // Navigate to dashboard on successful login
            if (authState.isAuthenticated) {
                navController.navigate(Screen.Dashboard.route) {
                    popUpTo(Screen.Login.route) { inclusive = true }
                }
            }
        }

        // Signup Screen
        composable(Screen.Signup.route) {
            SignupScreen(
                state = authState,
                onSignup = { email, password, firstName, lastName, companyName ->
                    authViewModel.onEvent(
                        AuthEvent.Signup(email, password, firstName, lastName, companyName)
                    )
                },
                onNavigateToLogin = {
                    navController.popBackStack()
                },
                onClearError = {
                    authViewModel.onEvent(AuthEvent.ClearError)
                }
            )

            // Navigate to dashboard on successful signup
            if (authState.isAuthenticated) {
                navController.navigate(Screen.Dashboard.route) {
                    popUpTo(Screen.Login.route) { inclusive = true }
                }
            }
        }

        // Dashboard Screen
        composable(Screen.Dashboard.route) {
            val dashboardViewModel: DashboardViewModel = hiltViewModel()
            val dashboardState by dashboardViewModel.state.collectAsState()

            DashboardScreen(
                state = dashboardState,
                userName = authState.user?.name ?: authState.user?.email,
                onRefresh = { dashboardViewModel.refresh() },
                onDocumentClick = { documentId ->
                    // TODO: Navigate to document detail
                },
                onViewAllDocuments = {
                    navController.navigate(Screen.Documents.route)
                },
                onUploadDocument = {
                    // TODO: Navigate to upload screen
                },
                onLogout = {
                    authViewModel.onEvent(AuthEvent.Logout)
                    navController.navigate(Screen.Login.route) {
                        popUpTo(0) { inclusive = true }
                    }
                }
            )
        }

        // Documents List Screen
        composable(Screen.Documents.route) {
            val documentsViewModel: DocumentListViewModel = hiltViewModel()
            val documentsState by documentsViewModel.state.collectAsState()

            DocumentListScreen(
                state = documentsState,
                onRefresh = { documentsViewModel.refresh() },
                onLoadMore = { documentsViewModel.loadMore() },
                onDocumentClick = { documentId ->
                    // TODO: Navigate to document detail
                },
                onStatusFilter = { status ->
                    documentsViewModel.setStatusFilter(status)
                },
                onSearch = { query ->
                    documentsViewModel.setSearchQuery(query)
                },
                onBack = {
                    navController.popBackStack()
                },
                onUpload = {
                    // TODO: Navigate to upload screen
                }
            )
        }
    }
}
