from django.contrib import admin

from .models import ChannelSubscription, Profile, ProfileBlock, ProfileReport


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'display_name', 'country_code', 'learning_language', 'updated_at')
    search_fields = ('user__username', 'user__email', 'display_name')


@admin.register(ChannelSubscription)
class ChannelSubscriptionAdmin(admin.ModelAdmin):
    list_display = ('user', 'channel_id', 'created_at')
    list_filter = ('channel_id',)
    search_fields = ('user__username', 'channel_id')


@admin.register(ProfileReport)
class ProfileReportAdmin(admin.ModelAdmin):
    list_display = ('reporter', 'reported', 'reason', 'created_at')
    list_filter = ('reason', 'created_at')
    search_fields = ('reporter__username', 'reported__username', 'details')
    readonly_fields = ('reporter', 'reported', 'reason', 'details', 'created_at')


@admin.register(ProfileBlock)
class ProfileBlockAdmin(admin.ModelAdmin):
    list_display = ('blocker', 'blocked', 'created_at')
    search_fields = ('blocker__username', 'blocked__username')
    readonly_fields = ('blocker', 'blocked', 'created_at')
