package com.example.alstudymentor.data.model

enum class AppRoute(val route: String) {
    Auth("auth"),
    Home("home"),
    Profile("profile"),
    Roadmap("roadmap"),
    Practice("practice"),
    Mentor("mentor")
}

data class UserProfile(
    val fullName: String = "",
    val email: String = "",
    val activeSubject: String = "Kotlin Android",
    val totalXp: Int = 0,
    val streakDays: Int = 0,
    val accuracyPercent: Int = 0,
    val completedStages: Int = 0
)

data class RoadmapStage(
    val stageNumber: Int,
    val title: String,
    val description: String,
    val isCompleted: Boolean = false
)

data class QuizItem(
    val id: Int,
    val subject: String,
    val question: String,
    val options: List<String>,
    val correctIndex: Int,
    val explanation: String
)

data class MentorMessage(
    val id: String,
    val isUser: Boolean,
    val content: String
)