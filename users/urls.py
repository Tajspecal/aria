from django.contrib.auth.views import LogoutView
from django.urls import path

from .views import (
    app_view,
    forgot_view,
    learn_view,
    login_view,
    password_change_view,
    profile_export_view,
    profile_block_toggle,
    profile_follow_toggle,
    profile_report_create,
    profile_update_view,
    presence_ping,
    register_view,
    welcome,
)

urlpatterns = [
    path('', welcome, name='welcome'),
    path('login/', login_view, name='login'),
    path('register/', register_view, name='register'),
    path('forgot/', forgot_view, name='forgot'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('learn/', learn_view, name='learn'),
    path('app/', app_view, name='app'),
    path('profile/update/', profile_update_view, name='profile_update'),
    path('profile/password/', password_change_view, name='password_change'),
    path('profile/export/', profile_export_view, name='profile_export'),
    path('profile/follow/', profile_follow_toggle, name='profile_follow'),
    path('profile/block/', profile_block_toggle, name='profile_block'),
    path('profile/report/', profile_report_create, name='profile_report'),
    path('presence/ping/', presence_ping, name='presence_ping'),
]
