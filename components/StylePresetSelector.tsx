
import React from 'react';

export type StylePreset = 'realistic' | 'sketch' | 'abstract' | 'materialistic';

interface StylePresetSelectorProps {
    selectedPreset: StylePreset | null;
    onSelectPreset: (preset: StylePreset | null) => void;
}

const styleOptions: { id: StylePreset, name: string }[] = [
    { id: 'realistic', name: 'Realistik' },
    { id: 'sketch', name: 'Sketch' },
    { id: 'abstract', name: 'Abstract' },
    { id: 'materialistic', name: 'Materyal' },
];

export const StylePresetSelector: React.FC<StylePresetSelectorProps> = React.memo(({ selectedPreset, onSelectPreset }) => {
    return (
        <div>
            <label className="block text-lg font-semibold text-gray-300 mb-2">Ön Tanımlı Stil Seçin (İsteğe Bağlı)</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {styleOptions.map((option) => (
                    <button
                        key={option.id}
                        onClick={() => onSelectPreset(selectedPreset === option.id ? null : option.id)}
                        className={`py-3 px-2 rounded-lg font-semibold transition-all duration-200 border-2 
                            ${selectedPreset === option.id 
                                ? 'bg-indigo-600 text-white border-indigo-400 ring-2 ring-indigo-400' 
                                : 'bg-gray-700 hover:bg-gray-600 border-gray-600'
                            }`
                        }
                    >
                        {option.name}
                    </button>
                ))}
            </div>
        </div>
    );
});
