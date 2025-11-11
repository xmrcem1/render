
import React, { useCallback, useRef } from 'react';

interface StyleReferenceUploaderProps {
    onFileSelect: (file: File) => void;
    onFileRemove: () => void;
    previewUrl: string | null;
}

export const StyleReferenceUploader: React.FC<StyleReferenceUploaderProps> = React.memo(({ onFileSelect, onFileRemove, previewUrl }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            onFileSelect(file);
        }
        // Reset the input value to allow re-selecting the same file
        event.target.value = '';
    };

    const handleClick = () => {
        if (!previewUrl) {
            fileInputRef.current?.click();
        }
    };

    const handleDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        if (!previewUrl) {
            const file = event.dataTransfer.files?.[0];
            if (file) {
                onFileSelect(file);
            }
        }
    }, [onFileSelect, previewUrl]);

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
    };

    return (
        <div>
            <label className="block text-lg font-semibold text-gray-300 mb-2">Referans Stil Görseli (İsteğe Bağlı)</label>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*"
                className="hidden"
            />
            <div
                onClick={handleClick}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                className="relative w-full h-32 border-2 border-dashed border-gray-600 hover:border-purple-500 rounded-xl flex justify-center items-center cursor-pointer transition-colors duration-300 bg-gray-900/50"
            >
                {previewUrl ? (
                    <>
                        <img src={previewUrl} alt="Style Preview" className="max-h-full max-w-full object-contain rounded-md" />
                        <button 
                            onClick={(e) => {
                                e.stopPropagation(); // Prevent the div's onClick from firing
                                onFileRemove();
                            }}
                            className="absolute top-1 right-1 bg-red-600/80 text-white rounded-full w-6 h-6 flex items-center justify-center font-bold hover:bg-red-500 transition-colors text-sm"
                            aria-label="Remove style reference"
                        >
                            &times;
                        </button>
                    </>
                ) : (
                    <div className="text-center text-gray-400">
                        <p className="mt-1 text-sm">Stil görselini buraya sürükleyin</p>
                        <p className="text-xs text-gray-500">ya da tıklayarak seçin</p>
                    </div>
                )}
            </div>
        </div>
    );
});
