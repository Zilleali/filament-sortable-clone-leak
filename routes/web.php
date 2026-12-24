<?php

use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect('/admin/items'));

// Reproduction only: sign in as the seeded demo user without a password form.
Route::get('/demo-login', function () {
    abort_unless(app()->isLocal(), 404);
    Auth::login(User::firstOrFail());

    return redirect('/admin/items');
});
