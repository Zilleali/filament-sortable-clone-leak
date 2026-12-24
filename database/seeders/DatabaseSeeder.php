<?php

namespace Database\Seeders;

use App\Models\Item;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::factory()->create(['name' => 'Demo', 'email' => 'demo@example.com']);

        foreach (range(1, 20) as $i) {
            Item::create([
                'name' => "Item {$i}",
                'code' => sprintf('C-%03d', $i),
                'status' => $i % 2 ? 'open' : 'closed',
            ]);
        }
    }
}
