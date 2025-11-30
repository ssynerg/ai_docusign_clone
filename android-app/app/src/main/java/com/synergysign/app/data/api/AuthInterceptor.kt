package com.synergysign.app.data.api

import com.synergysign.app.data.repository.TokenRepository
import kotlinx.coroutines.runBlocking
import okhttp3.Interceptor
import okhttp3.Response
import javax.inject.Inject
import javax.inject.Singleton

/**
 * OkHttp Interceptor for adding Authorization header
 * Automatically injects JWT token into requests
 */
@Singleton
class AuthInterceptor @Inject constructor(
    private val tokenRepository: TokenRepository
) : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val originalRequest = chain.request()
        
        // Get token synchronously (blocking)
        val token = runBlocking { tokenRepository.getAccessToken() }
        
        // If no token, proceed without auth header
        if (token.isNullOrEmpty()) {
            return chain.proceed(originalRequest)
        }
        
        // Add Authorization header
        val authenticatedRequest = originalRequest.newBuilder()
            .header("Authorization", "Bearer $token")
            .build()
        
        return chain.proceed(authenticatedRequest)
    }
}

/**
 * OkHttp Interceptor for handling 401 Unauthorized responses
 * Clears tokens and triggers re-authentication
 */
@Singleton
class UnauthorizedInterceptor @Inject constructor(
    private val tokenRepository: TokenRepository
) : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val response = chain.proceed(chain.request())
        
        if (response.code == 401) {
            // Token expired or invalid - clear stored tokens
            runBlocking { tokenRepository.clearTokens() }
        }
        
        return response
    }
}
