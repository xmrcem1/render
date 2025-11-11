
import React from 'react';
import { Loader } from './Loader';

interface ResultDisplayProps {
    imageUrl: string;
    onEdit: () => void;
    onReset: () => void;
    isLoading: boolean;
    onUndo: () => void;
    canUndo: boolean;
    onRegenerate: () => void;
    onGoBack: () => void;
    onGenerateVariations: () => void;
    onGenerateDifferentAngle: (file: File) => void;
    historyStack: string[];
    currentIndex: number;
    onThumbnailClick: (index: number) => void;
}

export const ResultDisplay: React.FC<ResultDisplayProps> = React.memo(({ imageUrl, onEdit, onReset, isLoading, onUndo, canUndo, onRegenerate, onGoBack, onGenerateVariations, onGenerateDifferentAngle, historyStack, currentIndex, onThumbnailClick }) => {
    
    const angleInputRef = React.useRef<HTMLInputElement>(null);

    const handleDownload = () => {
        const link = document.createElement('a');
        link.href = imageUrl;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        link.download = `render-${timestamp}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleAngleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            onGenerateDifferentAngle(file);
        }
        if (event.target) {
            event.target.value = '';
        }
    };

    const handleAngleButtonClick = () => {
        angleInputRef.current?.click();
    };

    return (
        <div className="w-full space-y-6">
            <input
                type="file"
                ref={angleInputRef}
                onChange={handleAngleFileSelect}
                accept="image/*"
                className="hidden"
            />
            <h2 className="text-2xl font-bold text-center text-purple-400">Render Sonucu</h2>
            <div className="relative w-full max-w-2xl mx-auto aspect-video bg-gray-900 rounded-xl overflow-hidden shadow-lg border-2 border-gray-700">
                {isLoading ? (
                    <div className="absolute inset-0 flex flex-col justify-center items-center bg-gray-900/80 z-10">
                        <Loader />
                        <p className="mt-4 text-gray-300">Yeni render oluşturuluyor...</p>
                    </div>
                ) : (
                    <img src={imageUrl} alt="Generated result" className="w-full h-full object-contain" />
                )}
            </div>

            {historyStack.length > 1 && (
                <div className="w-full max-w-2xl mx-auto">
                    <h3 className="text-lg font-semibold text-gray-300 mb-2">Varyasyonlar</h3>
                    <div className="flex space-x-3 p-2 bg-gray-900/50 rounded-lg overflow-x-auto scrollbar-thin">
                        {historyStack.map((thumbUrl, index) => (
                            <div
                                key={index}
                                onClick={() => onThumbnailClick(index)}
                                className={`relative flex-shrink-0 w-24 h-24 rounded-md overflow-hidden cursor-pointer transition-all duration-200 border-2 ${
                                    currentIndex === index ? 'border-indigo-500 scale-105' : 'border-transparent hover:border-gray-500'
                                }`}
                                role="button"
                                aria-label={`Varyasyon ${index + 1}`}
                                tabIndex={0}
                                onKeyDown={(e) => e.key === 'Enter' && onThumbnailClick(index)}
                            >
                                <img src={thumbUrl} alt={`Varyasyon ${index + 1}`} className="w-full h-full object-cover" />
                                <div className="absolute bottom-0 right-0 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded-tl-md">
                                    {index + 1}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="flex justify-center flex-wrap gap-4">
                <button 
                    onClick={onGoBack} 
                    disabled={isLoading}
                    className="px-6 py-3 bg-gray-600 text-white font-bold rounded-lg hover:bg-gray-500 disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors"
                >
                    Ayarları Değiştir
                </button>
                <button 
                    onClick={onReset} 
                    disabled={isLoading}
                    className="px-6 py-3 bg-red-700 text-white font-bold rounded-lg hover:bg-red-600 disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors"
                >
                    Yeni Render
                </button>
                 <button 
                    onClick={onUndo} 
                    disabled={isLoading || !canUndo}
                    className="px-6 py-3 bg-yellow-600 text-white font-bold rounded-lg hover:bg-yellow-500 disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors"
                >
                    Geri Al
                </button>
                <button 
                    onClick={onRegenerate}
                    disabled={isLoading}
                    className="px-6 py-3 bg-teal-600 text-white font-bold rounded-lg hover:bg-teal-500 disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors"
                >
                    Tekrar Oluştur
                </button>
                <button 
                    onClick={onGenerateVariations}
                    disabled={isLoading}
                    className="px-6 py-3 bg-purple-600 text-white font-bold rounded-lg hover:bg-purple-500 disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors"
                >
                    Varyasyon Oluştur
                </button>
                <button 
                    onClick={handleAngleButtonClick}
                    disabled={isLoading}
                    className="px-6 py-3 bg-orange-600 text-white font-bold rounded-lg hover:bg-orange-500 disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors"
                >
                    Farklı Açı
                </button>
                <button 
                    onClick={onEdit} 
                    disabled={isLoading}
                    className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-500 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors"
                >
                    Düzenle
                </button>
                <button 
                    onClick={handleDownload} 
                    disabled={isLoading}
                    className="px-6 py-3 bg-green-600 text-white font-bold rounded-lg hover:bg-green-500 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors"
                >
                    İndir
                </button>
            </div>
        </div>
    );
});
