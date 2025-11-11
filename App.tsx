import React, { useState, useCallback, useEffect } from 'react';
import { Header } from './components/Header';
import { ImageUploader } from './components/ImageUploader';
import { ResultDisplay } from './components/ResultDisplay';
import { Loader } from './components/Loader';
import { renderImageWithStyle } from './services/geminiService';
import { ImageModal } from './components/ImageModal';
import { GalleryModal } from './components/GalleryModal';
import { StyleReferenceUploader } from './components/StyleReferenceUploader';
import { StylePresetSelector, StylePreset } from './components/StylePresetSelector';

// Type definitions for selection tools and layers
export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type SelectionTool = 'box' | 'lasso';
export type Layer = {
    id: string;
    prompt: string;
    selectionRects: Rect[];
    lassoPaths: Point[][];
};

const GALLERY_LOCAL_STORAGE_KEY = 'renderHistoryGallery';

const dataUrlToFile = async (dataUrl: string, fileName: string): Promise<File> => {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return new File([blob], fileName, { type: blob.type || 'image/png' });
};


const App: React.FC = () => {
    const [sourceFile, setSourceFile] = useState<File | null>(null);
    const [styleReferenceFile, setStyleReferenceFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [stylePreviewUrl, setStylePreviewUrl] = useState<string | null>(null);
    const [selectedStylePreset, setSelectedStylePreset] = useState<StylePreset | null>(null);
    const [prompt, setPrompt] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    
    const [history, setHistory] = useState<{ stack: string[]; index: number }>({ stack: [], index: -1 });
    const resultImageUrl = history.index >= 0 ? history.stack[history.index] : null;

    const [view, setView] = useState<'uploader' | 'result'>('uploader');
    
    // Gallery State
    const [gallery, setGallery] = useState<string[]>([]);
    const [isGalleryOpen, setIsGalleryOpen] = useState<boolean>(false);

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [isCorrecting, setIsCorrecting] = useState<boolean>(false);
    
    // Layer and Tool State for Modal
    const [tool, setTool] = useState<SelectionTool>('box');
    const [layers, setLayers] = useState<Layer[]>([]);
    const [activeLayerId, setActiveLayerId] = useState<string | null>(null);

    // Load gallery from localStorage on initial mount
    useEffect(() => {
        try {
            const storedGallery = localStorage.getItem(GALLERY_LOCAL_STORAGE_KEY);
            if (storedGallery) {
                const parsedGallery = JSON.parse(storedGallery);
                if (Array.isArray(parsedGallery)) {
                    setGallery(parsedGallery);
                }
            }
        } catch (e) {
            console.error("Failed to load gallery from local storage", e);
            localStorage.removeItem(GALLERY_LOCAL_STORAGE_KEY); // Clear corrupted data
        }
    }, []);

    // Effect to create a preview URL for the source file
    useEffect(() => {
        if (sourceFile) {
            const url = URL.createObjectURL(sourceFile);
            setPreviewUrl(url);
            return () => URL.revokeObjectURL(url);
        } else {
            setPreviewUrl(null);
        }
    }, [sourceFile]);
    
    useEffect(() => {
        if (styleReferenceFile) {
            const url = URL.createObjectURL(styleReferenceFile);
            setStylePreviewUrl(url);
            return () => URL.revokeObjectURL(url);
        } else {
            setStylePreviewUrl(null);
        }
    }, [styleReferenceFile]);

    const saveToGallery = useCallback((imageUrl: string) => {
        setGallery(prevGallery => {
            const newGallery = [imageUrl, ...prevGallery.filter(img => img !== imageUrl)];
            const limitedGallery = newGallery.slice(0, 50); 
            localStorage.setItem(GALLERY_LOCAL_STORAGE_KEY, JSON.stringify(limitedGallery));
            return limitedGallery;
        });
    }, []);
    
    const resetLayers = useCallback(() => {
        setLayers([]);
        setActiveLayerId(null);
    }, []);

    const reset = useCallback(() => {
        setSourceFile(null);
        setStyleReferenceFile(null);
        setPreviewUrl(null);
        setStylePreviewUrl(null);
        setSelectedStylePreset(null);
        setPrompt('');
        setIsLoading(false);
        setError(null);
        setIsModalOpen(false);
        setHistory({ stack: [], index: -1 });
        resetLayers();
        setView('uploader');
    }, [resetLayers]);

    const handleFileSelect = useCallback((file: File) => {
        if (file.type.startsWith('image/')) {
            setError(null);
            setSourceFile(file);
            setHistory({ stack: [], index: -1 });
            setView('uploader');
        } else {
            setError('Lütfen bir görsel dosyası seçin.');
        }
    }, []);
    
    const handleStyleFileSelect = useCallback((file: File) => {
        if (file.type.startsWith('image/')) {
            setStyleReferenceFile(file);
            setSelectedStylePreset(null); // Deselect preset when a style image is chosen
        } else {
            setError('Lütfen stil referansı için bir görsel dosyası seçin.');
        }
    }, []);

    const handleStyleFileRemove = useCallback(() => {
        setStyleReferenceFile(null);
    }, []);

    const handleSelectPreset = useCallback((preset: StylePreset | null) => {
        setSelectedStylePreset(preset);
        if (preset) {
            setStyleReferenceFile(null); // Deselect style image when a preset is chosen
        }
    }, []);

    const addNewImageToHistory = useCallback((imageUrl: string) => {
        setHistory(prevHistory => {
            const newStack = [...prevHistory.stack.slice(0, prevHistory.index + 1), imageUrl];
            return {
                stack: newStack,
                index: newStack.length - 1
            };
        });
        saveToGallery(imageUrl);
    }, [saveToGallery]);

    const handleRender = useCallback(async () => {
        if (!sourceFile) {
            setError('Lütfen bir ana görsel seçin.');
            return;
        }
        if (!prompt && !styleReferenceFile && !selectedStylePreset) {
            setError('Lütfen bir stil tanımı girin, bir referans görsel seçin veya bir ön tanımlı stil seçin.');
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const imageUrl = await renderImageWithStyle(sourceFile, prompt, styleReferenceFile, selectedStylePreset);
            // DO NOT update sourceFile with the render result. This was the source of the state inconsistency bug.
            // The original sourceFile should be preserved for the "uploader" view until a user manually changes it.
            addNewImageToHistory(imageUrl);
            setView('result');
        } catch (err: any) {
            setError(err.message || 'Görsel render edilirken bir hata oluştu.');
        } finally {
            setIsLoading(false);
        }
    }, [sourceFile, prompt, styleReferenceFile, selectedStylePreset, addNewImageToHistory]);
    
    const handleRegenerate = useCallback(async () => {
        if (!resultImageUrl) {
            setError('Yeniden oluşturmak için bir sonuç görseli bulunamadı.');
            return;
        }
        setIsCorrecting(true);
        setError(null);
        try {
            const currentResultFile = await dataUrlToFile(resultImageUrl, `regen-source-${Date.now()}.png`);
            const imageUrl = await renderImageWithStyle(currentResultFile, prompt, styleReferenceFile, selectedStylePreset);
            addNewImageToHistory(imageUrl);
        } catch (err: any) {
            setError(err.message || 'Görsel yeniden oluşturulurken bir hata oluştu.');
        } finally {
            setIsCorrecting(false);
        }
    }, [resultImageUrl, prompt, styleReferenceFile, selectedStylePreset, addNewImageToHistory]);

    const handleGenerateVariations = useCallback(async () => {
        if (!resultImageUrl) {
            setError('Varyasyon oluşturmak için bir sonuç görseli bulunamadı.');
            return;
        }
        setIsCorrecting(true); 
        setError(null);
        try {
            const currentResultFile = await dataUrlToFile(resultImageUrl, `variation-source-${Date.now()}.png`);
            const imageUrl = await renderImageWithStyle(currentResultFile, prompt, styleReferenceFile, selectedStylePreset, true);
            addNewImageToHistory(imageUrl);
        } catch (err: any) {
            setError(err.message || 'Varyasyon oluşturulurken bir hata oluştu.');
        } finally {
            setIsCorrecting(false);
        }
    }, [resultImageUrl, prompt, styleReferenceFile, selectedStylePreset, addNewImageToHistory]);

    const handleGenerateDifferentAngle = useCallback(async (newAngleFile: File) => {
        if (!resultImageUrl) {
            setError('Farklı açı oluşturmak için bir sonuç görseli bulunamadı.');
            return;
        }

        setIsCorrecting(true); 
        setError(null);

        try {
            const styleReference = await dataUrlToFile(resultImageUrl, `style-ref-${Date.now()}.png`);
            const imageUrl = await renderImageWithStyle(
                newAngleFile, 
                prompt,       
                styleReference, 
                null,         
                false         
            );
            
            // DO NOT set source file here. This was the source of the critical state
            // inconsistency bug. All generation functions must follow the same rule:
            // only add to history, do not modify the original sourceFile.
            // setSourceFile(newAngleFile); 
            addNewImageToHistory(imageUrl);

        } catch (err: any) {
            setError(err.message || 'Farklı açı oluşturulurken bir hata oluştu.');
        } finally {
            setIsCorrecting(false);
        }
    }, [resultImageUrl, prompt, addNewImageToHistory]);

    const handleOpenModal = useCallback(() => {
        if (resultImageUrl) {
            const initialLayerId = `layer_${Date.now()}`;
            setLayers([{ id: initialLayerId, prompt: '', selectionRects: [], lassoPaths: [] }]);
            setActiveLayerId(initialLayerId);
            setIsModalOpen(true);
        }
    }, [resultImageUrl]);

    const handleCloseModal = useCallback(() => {
        setIsModalOpen(false);
        resetLayers();
    }, [resetLayers]);
    
    const handleCorrectionSubmit = useCallback(async (maskedImageFile: File, compositePrompt: string) => {
        if (!compositePrompt.trim()) return;

        setIsCorrecting(true);
        setError(null);
        
        try {
            const newImageUrl = await renderImageWithStyle(
                maskedImageFile, 
                compositePrompt, 
                null, 
                null, 
                false, 
                true /* isEditing */
            );

            addNewImageToHistory(newImageUrl);
            handleCloseModal();

        } catch (err: any) {
            setError(err.message || 'Görsel düzeltilirken bir hata oluştu.');
            handleCloseModal();
        } finally {
            setIsCorrecting(false);
        }
    }, [addNewImageToHistory, handleCloseModal]);

    const handleUndo = useCallback(() => {
        setHistory(prevHistory => {
            if (prevHistory.index > 0) {
                return { ...prevHistory, index: prevHistory.index - 1 };
            }
            return prevHistory;
        });
    }, []);

    const handleGoBack = useCallback(() => {
        setView('uploader');
    }, []);

    const handleShowResult = useCallback(() => {
        setView('result');
    }, []);

    const handleHistoryThumbnailClick = useCallback((index: number) => {
        setHistory(prev => ({ ...prev, index }));
    }, []);
    
    const handleSelectFromGallery = useCallback(async (imageUrl: string) => {
        try {
            setIsLoading(true);
            const imageFile = await dataUrlToFile(imageUrl, `gallery-image-${Date.now()}.png`);
            
            setError(null);
            setSourceFile(imageFile);
            setHistory({ stack: [], index: -1 });
            setView('uploader');
            setIsGalleryOpen(false);

        } catch (e) {
            setError("Seçilen görsel galeriden yüklenemedi.");
            console.error("Failed to convert data URL to file", e);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const handleGalleryClick = useCallback(() => setIsGalleryOpen(true), []);

    const renderMainContent = () => {
        if (view === 'result' && resultImageUrl) {
            return (
                <ResultDisplay
                    key={resultImageUrl}
                    imageUrl={resultImageUrl}
                    onEdit={handleOpenModal}
                    onReset={reset}
                    isLoading={isCorrecting}
                    onUndo={handleUndo}
                    canUndo={history.index > 0}
                    onRegenerate={handleRegenerate}
                    onGoBack={handleGoBack}
                    onGenerateVariations={handleGenerateVariations}
                    onGenerateDifferentAngle={handleGenerateDifferentAngle}
                    historyStack={history.stack}
                    currentIndex={history.index}
                    onThumbnailClick={handleHistoryThumbnailClick}
                />
            );
        }

        if (sourceFile) {
            return (
                <div className="w-full space-y-6">
                    <ImageUploader onImageSelect={handleFileSelect} previewUrl={previewUrl} />
                     <div className="space-y-4">
                        <StyleReferenceUploader 
                            onFileSelect={handleStyleFileSelect}
                            onFileRemove={handleStyleFileRemove}
                            previewUrl={stylePreviewUrl}
                        />
                        <StylePresetSelector 
                            selectedPreset={selectedStylePreset}
                            onSelectPreset={handleSelectPreset}
                        />
                         <div>
                            <label htmlFor="prompt" className="block text-lg font-semibold text-gray-300">Stil Tanımı (İsteğe Bağlı)</label>
                            <textarea
                                id="prompt"
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                                placeholder="Örn: Fotogerçekçi, 8k, stüdyo ışıklandırması. Referans görsel varsa buraya ek talimatlar yazın."
                                className="w-full h-28 p-3 bg-gray-800 border-2 border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors resize-none"
                            />
                         </div>
                    </div>
                    <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4">
                        <button
                            onClick={handleRender}
                            disabled={isLoading}
                            className="w-full py-4 text-lg font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 disabled:bg-gray-500 flex items-center justify-center space-x-2"
                        >
                            {isLoading ? <><Loader /> <span>Render Alınıyor...</span></> : (resultImageUrl ? 'Tekrar Render Al' : 'Render Al')}
                        </button>
                        {resultImageUrl && (
                             <button
                                onClick={handleShowResult}
                                disabled={isLoading}
                                className="w-full py-4 text-lg font-bold text-white bg-gray-600 rounded-lg hover:bg-gray-500 disabled:bg-gray-700"
                            >
                                Sonucu Görüntüle
                            </button>
                        )}
                    </div>
                </div>
            );
        }
        
        return <ImageUploader onImageSelect={handleFileSelect} previewUrl={null} />;
    };

    return (
        <div className="bg-gray-900 text-white min-h-screen font-sans">
            <Header onGalleryClick={handleGalleryClick} />
            <main className="container mx-auto max-w-4xl p-4 md:p-8">
                <div className="bg-gray-800/50 p-6 md:p-8 rounded-2xl shadow-2xl border border-gray-700 relative">
                    {isLoading && !resultImageUrl && (
                         <div className="absolute inset-0 flex flex-col justify-center items-center bg-gray-900/80 z-20 rounded-2xl">
                            <Loader />
                            <p className="mt-4 text-gray-300">Render Alınıyor...</p>
                        </div>
                    )}
                    {error && (
                        <div className="mb-4 p-3 bg-red-900/50 border border-red-700 text-red-300 rounded-lg text-center">
                            {error}
                            <button onClick={() => setError(null)} className="ml-4 font-bold">&times;</button>
                        </div>
                    )}
                    {renderMainContent()}
                </div>
            </main>
            <ImageModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                imageUrl={resultImageUrl || ''}
                tool={tool}
                setTool={setTool}
                layers={layers}
                setLayers={setLayers}
                activeLayerId={activeLayerId}
                setActiveLayerId={setActiveLayerId}
                onSubmit={handleCorrectionSubmit}
                isLoading={isCorrecting}
            />
            <GalleryModal
                isOpen={isGalleryOpen}
                onClose={() => setIsGalleryOpen(false)}
                images={gallery}
                onImageSelect={handleSelectFromGallery}
            />
        </div>
    );
};

export default App;