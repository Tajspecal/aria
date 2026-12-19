from django.contrib.auth.views import LogoutView
from django.urls import path

from . import dashboard_views, views


urlpatterns = [
    path('', views.welcome, name='welcome'),
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('forgot/', views.forgot_view, name='forgot'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('app/', dashboard_views.app_view, name='app'),
    path(
        'app/dictionary/review/',
        dashboard_views.app_view,
        {'dictionary_screen': 'review'},
        name='dictionary_review',
    ),
    path('profile/update/', views.profile_update_view, name='profile_update'),
    path('profile/password/', views.password_change_view, name='password_change'),
    path('profile/export/', views.profile_export_view, name='profile_export'),
    path('profile/follow/', views.profile_follow_toggle, name='profile_follow'),
    path('profile/block/', views.profile_block_toggle, name='profile_block'),
    path('profile/report/', views.profile_report_create, name='profile_report'),
    path('presence/ping/', views.presence_ping, name='presence_ping'),
]
