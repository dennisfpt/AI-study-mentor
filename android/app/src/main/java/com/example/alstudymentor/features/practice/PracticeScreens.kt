// features/practice/PracticeScreens.kt
package com.example.alstudymentor.features.practice

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.alstudymentor.core.designsystem.AccentCyan
import com.example.alstudymentor.core.designsystem.TextPrimary
import com.example.alstudymentor.core.designsystem.components.PrimaryActionButton
import com.example.alstudymentor.core.designsystem.components.SectionCard

@Composable
fun PracticeScreen(
    viewModel: QuizViewModel,
    onAnswerEvaluated: (Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    val question = viewModel.questions.getOrNull(viewModel.currentIndex)

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Practice Quiz · Score: ${viewModel.score}/${viewModel.answeredCount}",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
            color = TextPrimary
        )

        if (question != null) {
            SectionCard(
                title = "Question ${viewModel.currentIndex + 1}",
                subtitle = question.question
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    question.options.forEachIndexed { idx, option ->
                        OutlinedButton(
                            onClick = { viewModel.selectAnswer(idx, onAnswerEvaluated) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(text = option, color = TextPrimary)
                        }
                    }

                    if (viewModel.selectedOption != null) {
                        Text(
                            text = question.explanation,
                            color = AccentCyan,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 6.dp)
                        )
                        PrimaryActionButton(
                            text = "Next Question",
                            onClick = viewModel::nextQuestion,
                            modifier = Modifier.padding(top = 6.dp)
                        )
                    }
                }
            }
        }
    }
}