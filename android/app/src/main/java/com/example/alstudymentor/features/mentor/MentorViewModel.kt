// features/mentor/MentorViewModel.kt
package com.example.alstudymentor.features.mentor

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.example.alstudymentor.data.model.MentorMessage
import com.example.alstudymentor.data.repository.StudyRepository

class MentorViewModel(
    private val repository: StudyRepository = StudyRepository()
) {
    var inputText by mutableStateOf("")
        private set
    val messages = mutableStateListOf<MentorMessage>()

    fun clearHistory() {
        messages.clear()
        inputText = ""
    }

    fun updateInput(value: String) {
        inputText = value
    }

    fun sendMessage(subject: String, onMessageSent: () -> Unit = {}) {
        val clean = inputText.trim()
        if (clean.isEmpty()) return

        messages.add(
            MentorMessage(
                id = "u-${messages.size + 1}",
                isUser = true,
                content = clean
            )
        )
        val reply = repository.generateMentorReply(subject, clean)
        messages.add(
            MentorMessage(
                id = "m-${messages.size + 1}",
                isUser = false,
                content = reply
            )
        )
        inputText = ""
        onMessageSent()
    }
}