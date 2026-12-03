package com.example.alstudymentor.features.roadmap

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.alstudymentor.core.designsystem.AccentCyan
import com.example.alstudymentor.core.designsystem.TextPrimary
import com.example.alstudymentor.core.designsystem.TextSecondary
import com.example.alstudymentor.core.designsystem.components.SectionCard
import com.example.alstudymentor.data.model.RoadmapStage

@Composable
fun RoadmapScreen(
    subjectInput: String,
    activeSubject: String,
    stages: List<RoadmapStage>,
    onSubjectInputChange: (String) -> Unit,
    onBuildRoadmap: () -> Unit,
    onToggleStageComplete: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Learning Roadmap · $activeSubject",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
            color = TextPrimary
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            OutlinedTextField(
                value = subjectInput,
                onValueChange = onSubjectInputChange,
                label = { Text("Target topic or module") },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
            Button(onClick = onBuildRoadmap) {
                Text("Build")
            }
        }

        LazyColumn(
            verticalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.fillMaxSize()
        ) {
            items(stages, key = { it.stageNumber }) { stage ->
                SectionCard(
                    title = "Stage ${stage.stageNumber}: ${stage.title}",
                    subtitle = stage.description
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (stage.isCompleted) "Completed" else "Not started yet",
                            color = if (stage.isCompleted) AccentCyan else TextSecondary,
                            style = MaterialTheme.typography.labelLarge
                        )
                        Button(onClick = { onToggleStageComplete(stage.stageNumber) }) {
                            Text(if (stage.isCompleted) "Undo" else "Complete")
                        }
                    }
                }
            }
        }
    }
}