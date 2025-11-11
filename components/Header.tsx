
import React from 'react';

interface HeaderProps {
    onGalleryClick: () => void;
}

export const Header: React.FC<HeaderProps> = React.memo(({ onGalleryClick }) => {
    return (
        <header className="p-4 border-b-2 border-gray-800 relative">
            <div className="text-center">
                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
                    <span className="bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-500">
                        AI Realistic Renderer
                    </span>
                </h1>
                <p className="mt-2 text-gray-400">Görselinizi yükleyin, stilinizi tanımlayın ve yapay zekanın render almasını izleyin.</p>
            </div>
            <div className="absolute top-1/2 right-4 -translate-y-1/2">
                <button 
                    onClick={onGalleryClick} 
                    className="px-4 py-2 bg-gray-700 text-white font-semibold rounded-lg hover:bg-gray-600 transition-colors"
                >
                    Galeri
                </button>
            </div>
        </header>
    );
});
