package com.example.alstudymentor.data.repository

import com.example.alstudymentor.data.model.QuizItem
import com.example.alstudymentor.data.model.RoadmapStage
import com.example.alstudymentor.data.model.UserProfile

class StudyRepository {

    companion object {
        const val DEMO_EMAIL = "dennis@studymentor.vn"
        const val DEMO_PASSWORD = "Dennis@123"
        const val DEMO_NAME = "Dennis"
    }

    fun createEmptyProfileForNewUser(
        fullName: String,
        email: String,
        activeSubject: String = "Kotlin Android"
    ): UserProfile = UserProfile(
        fullName = fullName.trim().ifBlank { "New Learner" },
        email = email.trim(),
        activeSubject = activeSubject.ifBlank { "Kotlin Android" },
        totalXp = 0,
        streakDays = 0,
        accuracyPercent = 0,
        completedStages = 0
    )

    fun getInitialRoadmapForNewUser(subject: String): List<RoadmapStage> {
        val cleanSubject = subject.ifBlank { "Kotlin Android" }
        return listOf(
            RoadmapStage(
                stageNumber = 1,
                title = "$cleanSubject: Core Foundations",
                description = "Start from basic concepts and structure of $cleanSubject.",
                isCompleted = false
            ),
            RoadmapStage(
                stageNumber = 2,
                title = "$cleanSubject: State & Architecture",
                description = "Organize state, ViewModel, and module responsibilities.",
                isCompleted = false
            ),
            RoadmapStage(
                stageNumber = 3,
                title = "$cleanSubject: Practice & Error Handling",
                description = "Solve exercises, validate inputs, and handle edge cases.",
                isCompleted = false
            ),
            RoadmapStage(
                stageNumber = 4,
                title = "$cleanSubject: Mini Project & Review",
                description = "Put everything together into a complete task.",
                isCompleted = false
            )
        )
    }

    fun getPracticeQuizzes(subject: String): List<QuizItem> {
        val cleanSubject = subject.ifBlank { "Kotlin Android" }
        return listOf(
            QuizItem(
                id = 1,
                subject = cleanSubject,
                question = "Why separate UI screens from ViewModel and Repository in $cleanSubject?",
                options = listOf(
                    "To keep state management, data access, and UI modular and maintainable",
                    "To put all code into a single Activity file",
                    "To skip input validation",
                    "To avoid testing"
                ),
                correctIndex = 0,
                explanation = "Separating UI, ViewModel, and Repository keeps each module focused and easy to maintain."
            ),
            QuizItem(
                id = 2,
                subject = cleanSubject,
                question = "What should happen when a user submits an empty login form?",
                options = listOf(
                    "Block login and display a clear validation message",
                    "Navigate to home screen anyway",
                    "Crash the application",
                    "Ignore the click silently"
                ),
                correctIndex = 0,
                explanation = "Validating empty fields before authenticating prevents invalid sessions."
            )
        )
    }

    fun generateMentorReply(subject: String, prompt: String): String {
        val cleanPrompt = prompt.trim()
        return "[$subject Mentor] Focus on breaking \"$cleanPrompt\" into small steps: (1) clarify the input/goal, (2) apply the core concept cleanly, and (3) test edge cases."
    }
}