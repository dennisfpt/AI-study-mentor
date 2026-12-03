package com.example.alstudymentor.core.navigation

import com.example.alstudymentor.data.model.AppRoute

class AppNavigator(initialRoute: AppRoute = AppRoute.Auth) {
    var currentRoute: AppRoute = initialRoute
        private set

    fun navigateTo(route: AppRoute) {
        currentRoute = route
    }
}