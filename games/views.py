from django.contrib.auth.decorators import login_required
from django.shortcuts import redirect


@login_required
def games_view(request):
    return redirect('/app/?tab=games')
