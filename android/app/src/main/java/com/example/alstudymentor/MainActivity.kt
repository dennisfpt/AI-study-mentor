package com.example.alstudymentor

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.example.alstudymentor.core.designsystem.AIStudyMentorTheme
import com.example.alstudymentor.core.designsystem.NavyBackground
import com.example.alstudymentor.core.designsystem.components.PrimaryActionButton
import com.example.alstudymentor.core.designsystem.components.SectionCard
import com.example.alstudymentor.data.model.AppRoute
import com.example.alstudymentor.data.model.RoadmapStage
import com.example.alstudymentor.data.model.UserProfile
import com.example.alstudymentor.data.repository.StudyRepository
import com.example.alstudymentor.features.auth.AuthScreen
import com.example.alstudymentor.features.auth.AuthViewModel
import com.example.alstudymentor.features.mentor.MentorScreen
import com.example.alstudymentor.features.mentor.MentorViewModel
import com.example.alstudymentor.features.practice.PracticeScreen
import com.example.alstudymentor.features.practice.QuizViewModel
import com.example.alstudymentor.features.roadmap.RoadmapScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val repository = StudyRepository()

        setContent {
            AIStudyMentorTheme {
                var currentRoute by remember { mutableStateOf(AppRoute.Auth) }
                var profile by remember {
                    mutableStateOf(
                        repository.createEmptyProfileForNewUser(
                            fullName = StudyRepository.DEMO_NAME,
                            email = StudyRepository.DEMO_EMAIL
                        )
                    )
                }
                var subjectInput by remember { mutableStateOf(profile.activeSubject) }
                var stages by remember {
                    mutableStateOf<List<RoadmapStage>>(
                        repository.getInitialRoadmapForNewUser(profile.activeSubject)
                    )
                }

                val authViewModel = remember { AuthViewModel() }
                val quizViewModel = remember {
                    QuizViewModel(repository).apply { loadQuestions(profile.activeSubject) }
                }
                val mentorViewModel = remember { MentorViewModel(repository) }

                fun refreshProgressMetrics(updatedProfile: UserProfile, updatedStages: List<RoadmapStage>) {
                    val doneCount = updatedStages.count { it.isCompleted }
                    val accuracy = if (quizViewModel.answeredCount > 0) {
                        (quizViewModel.score * 100) / quizViewModel.answeredCount
                    } else {
                        0
                    }
                    profile = updatedProfile.copy(
                        completedStages = doneCount,
                        accuracyPercent = accuracy
                    )
                }

                Scaffold(
                    containerColor = NavyBackground,
                    bottomBar = {
                        if (currentRoute != AppRoute.Auth) {
                            NavigationBar {
                                listOf(
                                    AppRoute.Home to "Home",
                                    AppRoute.Roadmap to "Roadmap",
                                    AppRoute.Practice to "Quiz",
                                    AppRoute.Mentor to "Mentor",
                                    AppRoute.Profile to "Profile"
                                ).forEach { (route, label) ->
                                    NavigationBarItem(
                                        selected = currentRoute == route,
                                        onClick = { currentRoute = route },
                                        label = { Text(label) },
                                        icon = {}
                                    )
                                }
                            }
                        }
                    }
                ) { innerPadding ->
                    when (currentRoute) {
                        AppRoute.Auth -> AuthScreen(
                            viewModel = authViewModel,
                            onAuthenticated = { result ->
                                val freshProfile = repository.createEmptyProfileForNewUser(
                                    fullName = result.fullName,
                                    email = result.email,
                                    activeSubject = profile.activeSubject
                                )
                                val freshStages = repository.getInitialRoadmapForNewUser(freshProfile.activeSubject)
                                mentorViewModel.clearHistory()
                                quizViewModel.loadQuestions(freshProfile.activeSubject)
                                profile = freshProfile
                                stages = freshStages
                                currentRoute = AppRoute.Home
                            },
                            modifier = Modifier.padding(innerPadding)
                        )

                        AppRoute.Home -> HomeSummaryScreen(
                            profile = profile,
                            totalStages = stages.size,
                            onOpenRoadmap = { currentRoute = AppRoute.Roadmap },
                            onOpenPractice = { currentRoute = AppRoute.Practice },
                            onOpenMentor = { currentRoute = AppRoute.Mentor },
                            modifier = Modifier.padding(innerPadding)
                        )

                        AppRoute.Roadmap -> RoadmapScreen(
                            subjectInput = subjectInput,
                            activeSubject = profile.activeSubject,
                            stages = stages,
                            onSubjectInputChange = { subjectInput = it },
                            onBuildRoadmap = {
                                val nextSubject = subjectInput.trim().ifBlank { "Kotlin Android" }
                                val nextStages = repository.getInitialRoadmapForNewUser(nextSubject)
                                quizViewModel.loadQuestions(nextSubject)
                                stages = nextStages
                                refreshProgressMetrics(
                                    profile.copy(activeSubject = nextSubject),
                                    nextStages
                                )
                            },
                            onToggleStageComplete = { stageNum ->
                                val nextStages = stages.map { st ->
                                    if (st.stageNumber == stageNum) st.copy(isCompleted = !st.isCompleted) else st
                                }
                                val completedNow = nextStages.count { it.isCompleted }
                                val xpDelta = if (completedNow > profile.completedStages) 25 else 0
                                stages = nextStages
                                refreshProgressMetrics(
                                    profile.copy(
                                        totalXp = profile.totalXp + xpDelta,
                                        streakDays = if (completedNow > 0 && profile.streakDays == 0) 1 else profile.streakDays
                                    ),
                                    nextStages
                                )
                            },
                            modifier = Modifier.padding(innerPadding)
                        )

                        AppRoute.Practice -> PracticeScreen(
                            viewModel = quizViewModel,
                            onAnswerEvaluated = { isCorrect ->
                                refreshProgressMetrics(
                                    profile.copy(
                                        totalXp = profile.totalXp + if (isCorrect) 20 else 5,
                                        streakDays = if (profile.streakDays == 0) 1 else profile.streakDays
                                    ),
                                    stages
                                )
                            },
                            modifier = Modifier.padding(innerPadding)
                        )

                        AppRoute.Mentor -> MentorScreen(
                            activeSubject = profile.activeSubject,
                            viewModel = mentorViewModel,
                            onMessageSent = {
                                refreshProgressMetrics(
                                    profile.copy(
                                        totalXp = profile.totalXp + 10,
                                        streakDays = if (profile.streakDays == 0) 1 else profile.streakDays
                                    ),
                                    stages
                                )
                            },
                            modifier = Modifier.padding(innerPadding)
                        )

                        AppRoute.Profile -> ProfileSummaryScreen(
                            profile = profile,
                            totalStages = stages.size,
                            onSignOut = { currentRoute = AppRoute.Auth },
                            modifier = Modifier.padding(innerPadding)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun HomeSummaryScreen(
    profile: UserProfile,
    totalStages: Int,
    onOpenRoadmap: () -> Unit,
    onOpenPractice: () -> Unit,
    onOpenMentor: () -> Unit,
    modifier: Modifier = Modifier
) {
    val progressPercent = if (totalStages > 0) (profile.completedStages * 100) / totalStages else 0

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        SectionCard(
            title = "Welcome, ${profile.fullName}",
            subtitle = "Active Module: ${profile.activeSubject}"
        ) {
            Text(
                text = "XP: ${profile.totalXp} · Streak: ${profile.streakDays} days · Progress: $progressPercent% · Accuracy: ${profile.accuracyPercent}%"
            )
            Column(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.padding(top = 12.dp)
            ) {
                PrimaryActionButton(text = "Open Roadmap", onClick = onOpenRoadmap)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    PrimaryActionButton(
                        text = "Practice Quiz",
                        onClick = onOpenPractice,
                        modifier = Modifier.weight(1f)
                    )
                    PrimaryActionButton(
                        text = "AI Mentor",
                        onClick = onOpenMentor,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }
}

@Composable
private fun ProfileSummaryScreen(
    profile: UserProfile,
    totalStages: Int,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier
) {
    val progressPercent = if (totalStages > 0) (profile.completedStages * 100) / totalStages else 0

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        SectionCard(
            title = profile.fullName.ifBlank { "New Learner" },
            subtitle = profile.email.ifBlank { "No email connected" }
        ) {
            Text(text = "Focus: ${profile.activeSubject}")
            Text(text = "Total XP: ${profile.totalXp} · Streak: ${profile.streakDays} days")
            Text(text = "Roadmap Progress: $progressPercent% · Accuracy: ${profile.accuracyPercent}%")
            PrimaryActionButton(
                text = "Sign Out",
                onClick = onSignOut,
                modifier = Modifier.padding(top = 12.dp)
            )
        }
    }
}