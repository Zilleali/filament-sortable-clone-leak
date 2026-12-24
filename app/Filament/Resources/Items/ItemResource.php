<?php

namespace App\Filament\Resources\Items;

use App\Filament\Resources\Items\Pages\ListItems;
use App\Models\Item;
use Filament\Resources\Resource;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

class ItemResource extends Resource
{
    protected static ?string $model = Item::class;

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('name')->sortable(),
                TextColumn::make('code')->sortable(),
                TextColumn::make('status')->sortable(),
            ])
            // The column manager renders a list with x-sortable for reordering columns.
            ->reorderableColumns();
    }

    public static function getPages(): array
    {
        return [
            'index' => ListItems::route('/'),
        ];
    }
}
