// features/auth/AuthScreens.kt
package com.example.alstudymentor.features.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.example.alstudymentor.core.designsystem.AccentCyan
import com.example.alstudymentor.core.designsystem.ErrorRed
import com.example.alstudymentor.core.designsystem.TextPrimary
import com.example.alstudymentor.core.designsystem.components.PrimaryActionButton
import com.example.alstudymentor.core.designsystem.components.SectionCard
import com.example.alstudymentor.data.repository.StudyRepository

@Composable
fun AuthScreen(
    viewModel: AuthViewModel,
    onAuthenticated: (AuthResult) -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text(
            text = "AI Study Mentor",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.ExtraBold,
            color = TextPrimary
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
                onClick = { viewModel.switchMode(false) },
                modifier = Modifier.weight(1f)
            ) {
                Text(
                    text = "Sign In",
                    color = if (!viewModel.isRegisterMode) AccentCyan else TextPrimary
                )
            }
            OutlinedButton(
                onClick = { viewModel.switchMode(true) },
                modifier = Modifier.weight(1f)
            ) {
                Text(
                    text = "Register",
                    color = if (viewModel.isRegisterMode) AccentCyan else TextPrimary
                )
            }
        }

        SectionCard(
            title = if (viewModel.isRegisterMode) "Create New Account" else "Sign In",
            subtitle = if (viewModel.isRegisterMode) {
                "New accounts start with 0 XP, 0 streak, and empty progress."
            } else {
                "Demo account: ${StudyRepository.DEMO_EMAIL} / ${StudyRepository.DEMO_PASSWORD}"
            }
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                if (viewModel.isRegisterMode) {
                    OutlinedTextField(
                        value = viewModel.fullName,
                        onValueChange = viewModel::updateFullName,
                        label = { Text("Full name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                OutlinedTextField(
                    value = viewModel.email,
                    onValueChange = viewModel::updateEmail,
                    label = { Text("Email") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = viewModel.password,
                    onValueChange = viewModel::updatePassword,
                    label = { Text("Password") },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth()
                )

                viewModel.errorMessage?.let { err ->
                    Text(
                        text = err,
                        color = ErrorRed,
                        style = MaterialTheme.typography.bodySmall
                    )
                }

                PrimaryActionButton(
                    text = if (viewModel.isRegisterMode) "Register & Start Fresh" else "Sign In",
                    onClick = { viewModel.submit(onAuthenticated) }
                )

                if (!viewModel.isRegisterMode) {
                    TextButton(
                        onClick = viewModel::fillDemoCredentials,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Use Demo Credentials", color = AccentCyan)
                    }
                }
            }
        }
    }
}