// features/auth/AuthViewModel.kt
package com.example.alstudymentor.features.auth

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.example.alstudymentor.data.repository.StudyRepository

data class AuthResult(
    val fullName: String,
    val email: String,
    val isNewRegistration: Boolean
)

class AuthViewModel {
    var isRegisterMode by mutableStateOf(false)
        private set
    var fullName by mutableStateOf("")
        private set
    var email by mutableStateOf(StudyRepository.DEMO_EMAIL)
        private set
    var password by mutableStateOf(StudyRepository.DEMO_PASSWORD)
        private set
    var errorMessage by mutableStateOf<String?>(null)
        private set

    fun switchMode(register: Boolean) {
        isRegisterMode = register
        errorMessage = null
        if (register) {
            fullName = ""
            email = ""
            password = ""
        } else {
            fillDemoCredentials()
        }
    }

    fun fillDemoCredentials() {
        fullName = StudyRepository.DEMO_NAME
        email = StudyRepository.DEMO_EMAIL
        password = StudyRepository.DEMO_PASSWORD
        errorMessage = null
    }

    fun updateFullName(value: String) {
        fullName = value
        errorMessage = null
    }

    fun updateEmail(value: String) {
        email = value
        errorMessage = null
    }

    fun updatePassword(value: String) {
        password = value
        errorMessage = null
    }

    fun submit(onSuccess: (AuthResult) -> Unit) {
        val cleanName = fullName.trim()
        val cleanEmail = email.trim()
        val cleanPass = password.trim()

        if (isRegisterMode && cleanName.isEmpty()) {
            errorMessage = "Please enter your full name."
            return
        }
        if (cleanEmail.isEmpty() || "@" !in cleanEmail) {
            errorMessage = "Please enter a valid email address."
            return
        }
        if (cleanPass.length < 4) {
            errorMessage = "Password must be at least 4 characters."
            return
        }

        val resolvedName = if (cleanName.isNotEmpty()) {
            cleanName
        } else {
            cleanEmail.substringBefore("@").replaceFirstChar { it.uppercase() }
        }

        errorMessage = null
        onSuccess(
            AuthResult(
                fullName = resolvedName,
                email = cleanEmail,
                isNewRegistration = isRegisterMode
            )
        )
    }
}