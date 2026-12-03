// features/practice/QuizViewModel.kt
package com.example.alstudymentor.features.practice

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.example.alstudymentor.data.model.QuizItem
import com.example.alstudymentor.data.repository.StudyRepository

class QuizViewModel(
    private val repository: StudyRepository = StudyRepository()
) {
    var questions by mutableStateOf<List<QuizItem>>(emptyList())
        private set
    var currentIndex by mutableStateOf(0)
        private set
    var selectedOption by mutableStateOf<Int?>(null)
        private set
    var score by mutableStateOf(0)
        private set
    var answeredCount by mutableStateOf(0)
        private set

    fun resetProgress() {
        score = 0
        answeredCount = 0
        currentIndex = 0
        selectedOption = null
    }

    fun loadQuestions(subject: String) {
        questions = repository.getPracticeQuizzes(subject)
        resetProgress()
    }

    fun selectAnswer(optionIndex: Int, onAnswerEvaluated: (isCorrect: Boolean) -> Unit) {
        if (selectedOption != null) return
        val current = questions.getOrNull(currentIndex) ?: return
        selectedOption = optionIndex
        answeredCount += 1
        val isCorrect = optionIndex == current.correctIndex
        if (isCorrect) {
            score += 1
        }
        onAnswerEvaluated(isCorrect)
    }

    fun nextQuestion() {
        if (currentIndex + 1 < questions.size) {
            currentIndex += 1
            selectedOption = null
        } else {
            currentIndex = 0
            selectedOption = null
        }
    }
}