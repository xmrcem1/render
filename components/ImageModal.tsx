import React, { useRef, useEffect, MouseEvent, useState, useCallback } from 'react';
import { Point, Rect, SelectionTool, Layer } from '../App';
import { Loader } from './Loader';

interface ImageModalProps {
    isOpen: boolean;
    onClose: () => void;
    imageUrl: string;
    tool: SelectionTool;
    setTool: (tool: SelectionTool) => void;
    layers: Layer[];
    setLayers: React.Dispatch<React.SetStateAction<Layer[]>>;
    activeLayerId: string | null;
    setActiveLayerId: (id: string | null) => void;
    onSubmit: (maskedImageFile: File, compositePrompt: string) => void;
    isLoading: boolean;
}

export const ImageModal: React.FC<ImageModalProps> = ({
    isOpen,
    onClose,
    imageUrl,
    tool,
    setTool,
    layers,
    setLayers,
    activeLayerId,
    setActiveLayerId,
    onSubmit,
    isLoading
}) => {
    const modalRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const [imageRenderInfo, setImageRenderInfo] = useState({ drawWidth: 0, drawHeight: 0, offsetX: 0, offsetY: 0 });
    const [isDrawing, setIsDrawing] = useState(false);
    
    // Draw all layers on canvas, highlighting the active one
    const drawCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        const img = imageRef.current;
        if (!canvas || !ctx || !img || !img.complete || img.naturalWidth === 0) return;

        const container = canvas.parentElement as HTMLElement;
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;

        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        const canvasAspect = canvas.width / canvas.height;
        const imageAspect = img.naturalWidth / img.naturalHeight;
        
        let drawWidth, drawHeight, offsetX, offsetY;
        if (canvasAspect > imageAspect) {
            drawHeight = canvas.height;
            drawWidth = drawHeight * imageAspect;
            offsetX = (canvas.width - drawWidth) / 2;
            offsetY = 0;
        } else {
            drawWidth = canvas.width;
            drawHeight = drawWidth / imageAspect;
            offsetX = 0;
            offsetY = (canvas.height - drawHeight) / 2;
        }

        setImageRenderInfo({ drawWidth, drawHeight, offsetX, offsetY });
        ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

        const scaleX = drawWidth / img.naturalWidth;
        const scaleY = drawHeight / img.naturalHeight;

        ctx.save();
        ctx.translate(offsetX, offsetY);
        ctx.scale(scaleX, scaleY);
        
        layers.forEach(layer => {
            const isActive = layer.id === activeLayerId;
            ctx.strokeStyle = isActive ? 'rgba(59, 130, 246, 0.9)' : 'rgba(236, 72, 153, 0.6)';
            ctx.fillStyle = isActive ? 'rgba(59, 130, 246, 0.5)' : 'rgba(236, 72, 153, 0.3)';
            ctx.lineWidth = 2 / Math.min(scaleX, scaleY);

            layer.selectionRects.forEach(rect => {
                ctx.beginPath();
                ctx.rect(rect.x, rect.y, rect.width, rect.height);
                ctx.stroke();
                ctx.fill();
            });
            
            layer.lassoPaths.forEach(path => {
                if (path.length < 2) return;
                ctx.beginPath();
                ctx.moveTo(path[0].x, path[0].y);
                for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
                if (path.length > 2) ctx.closePath();
                ctx.stroke();
                ctx.fill();
            });
        });

        ctx.restore();
    }, [layers, activeLayerId]);

    // Setup and redraw effects
    useEffect(() => {
        if (!isOpen) return;
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = imageUrl;
        imageRef.current = img;
        img.onload = drawCanvas;
        const canvasElement = canvasRef.current?.parentElement;
        if (!canvasElement) return;
        const resizeObserver = new ResizeObserver(drawCanvas);
        resizeObserver.observe(canvasElement);
        return () => resizeObserver.disconnect();
    }, [isOpen, imageUrl, drawCanvas]);

    useEffect(drawCanvas, [layers, activeLayerId, drawCanvas]);

    // Modal accessibility
    useEffect(() => {
        if (!isOpen) return;
        const previouslyFocusedElement = document.activeElement as HTMLElement;
        modalRef.current?.focus();
        const handleKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            previouslyFocusedElement?.focus();
        };
    }, [isOpen, onClose]);

    // Mouse drawing handlers
    const getPointFromEvent = (e: MouseEvent<HTMLCanvasElement>): Point => {
        const canvas = canvasRef.current;
        const img = imageRef.current;
        if (!canvas || !img) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        const { drawWidth, drawHeight, offsetX, offsetY } = imageRenderInfo;
        const scaleX = img.naturalWidth / drawWidth;
        const scaleY = img.naturalHeight / drawHeight;
        const canvasX = e.clientX - rect.left - offsetX;
        const canvasY = e.clientY - rect.top - offsetY;
        return { x: canvasX * scaleX, y: canvasY * scaleY };
    };

    const handleMouseDown = (e: MouseEvent<HTMLCanvasElement>) => {
        if (!activeLayerId) return;
        setIsDrawing(true);
        const startPoint = getPointFromEvent(e);
        setLayers(currentLayers => currentLayers.map(layer => {
            if (layer.id !== activeLayerId) return layer;
            if (tool === 'box') {
                return { ...layer, selectionRects: [...layer.selectionRects, { ...startPoint, width: 0, height: 0 }] };
            }
            return { ...layer, lassoPaths: [...layer.lassoPaths, [startPoint]] };
        }));
    };

    const handleMouseMove = (e: MouseEvent<HTMLCanvasElement>) => {
        if (!isDrawing || !activeLayerId) return;
        const currentPoint = getPointFromEvent(e);
        setLayers(currentLayers => currentLayers.map(layer => {
            if (layer.id !== activeLayerId) return layer;
            if (tool === 'box') {
                const rects = [...layer.selectionRects];
                const currentRect = rects[rects.length - 1];
                currentRect.width = currentPoint.x - currentRect.x;
                currentRect.height = currentPoint.y - currentRect.y;
                return { ...layer, selectionRects: rects };
            }
            const paths = [...layer.lassoPaths];
            const currentPath = paths[paths.length - 1];
            paths[paths.length - 1] = [...currentPath, currentPoint];
            return { ...layer, lassoPaths: paths };
        }));
    };

    const handleMouseUp = () => {
        if (isDrawing && tool === 'box') {
             setLayers(currentLayers => currentLayers.map(layer => {
                if (layer.id !== activeLayerId) return layer;
                const rects = [...layer.selectionRects];
                const lastRect = rects[rects.length-1];
                if(lastRect){
                    // Normalize the rectangle
                    if(lastRect.width < 0){
                        lastRect.x = lastRect.x + lastRect.width;
                        lastRect.width = Math.abs(lastRect.width);
                    }
                    if(lastRect.height < 0){
                        lastRect.y = lastRect.y + lastRect.height;
                        lastRect.height = Math.abs(lastRect.height);
                    }
                }
                return {...layer, selectionRects: rects};
             }));
        }
        setIsDrawing(false);
    };

    // Layer management functions
    const addLayer = () => {
        const newId = `layer_${Date.now()}`;
        const newLayer: Layer = { id: newId, prompt: '', selectionRects: [], lassoPaths: [] };
        setLayers(current => [...current, newLayer]);
        setActiveLayerId(newId);
    };
    
    const removeLayer = (id: string) => {
        setLayers(current => current.filter(l => l.id !== id));
        if (activeLayerId === id) {
            const remainingLayers = layers.filter(l => l.id !== id);
            setActiveLayerId(remainingLayers.length > 0 ? remainingLayers[remainingLayers.length-1].id : null);
        }
    };
    
    const moveLayer = (id: string, direction: 'up' | 'down') => {
        setLayers(current => {
            const index = current.findIndex(l => l.id === id);
            if (index === -1) return current;
            if (direction === 'up' && index === 0) return current;
            if (direction === 'down' && index === current.length - 1) return current;
            
            const newIndex = direction === 'up' ? index - 1 : index + 1;
            const newLayers = [...current];
            const [movedLayer] = newLayers.splice(index, 1);
            newLayers.splice(newIndex, 0, movedLayer);
            return newLayers;
        });
    };

    const updateLayerPrompt = (id: string, newPrompt: string) => {
        setLayers(current => current.map(l => l.id === id ? { ...l, prompt: newPrompt } : l));
    };

    // Submit handler
    const handleSubmit = () => {
        const img = imageRef.current;
        if (!img) return;

        const promptParts = layers.map((layer, index) => {
            const orderHint = layers.length > 1 ? (index === 0 ? "(En Arka) " : (index === layers.length - 1 ? "(En Ön) " : "")) : "";
            return `${orderHint}Katman ${index + 1}: ${layer.prompt}`;
        });
        const compositePrompt = promptParts.join('\n');

        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = img.naturalWidth;
        maskCanvas.height = img.naturalHeight;
        const ctx = maskCanvas.getContext('2d');
        if (!ctx) return;
        
        ctx.drawImage(img, 0, 0);
        ctx.fillStyle = 'rgb(255, 0, 255)';

        layers.forEach(layer => {
            layer.selectionRects.forEach(rect => {
                if (rect) ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
            });
            layer.lassoPaths.forEach(path => {
                if (path.length < 3) return;
                ctx.beginPath();
                ctx.moveTo(path[0].x, path[0].y);
                for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
                ctx.closePath();
                ctx.fill();
            });
        });
        
        maskCanvas.toBlob((blob) => {
            if (blob) {
                const maskedFile = new File([blob], "masked_image.png", { type: "image/png" });
                onSubmit(maskedFile, compositePrompt);
            }
        }, 'image/png', 1);
    };
    
    if (!isOpen) return null;

    const hasSelection = layers.some(l => l.selectionRects.length > 0 || l.lassoPaths.length > 0);
    const hasPromptForSelection = layers.every(l => (l.selectionRects.length > 0 || l.lassoPaths.length > 0) ? l.prompt.trim() !== '' : true);
    const isSubmittable = hasSelection && hasPromptForSelection && !isLoading;

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
            <div 
                ref={modalRef}
                className="bg-gray-900 w-full h-full max-w-7xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden" 
                onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1}
            >
                <header className="p-4 border-b-2 border-gray-700 flex justify-between items-center flex-shrink-0">
                    <h2 id="modal-title" className="text-xl font-bold text-purple-400">Görseli Katmanlarla Düzenle</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white text-3xl leading-none" aria-label="Kapat">&times;</button>
                </header>
                <div className="flex-grow flex flex-col md:flex-row p-4 gap-4 min-h-0">
                    <div className="flex-grow relative h-full w-full md:w-3/4 bg-black/20 rounded-lg">
                       <canvas ref={canvasRef} className="w-full h-full object-contain cursor-crosshair" onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp} />
                    </div>
                    <div className="w-full md:w-1/4 flex flex-col space-y-4 flex-shrink-0">
                        <div className="flex gap-2">
                           <button onClick={() => setTool('box')} className={`w-full py-2 rounded-lg font-semibold transition-colors ${tool === 'box' ? 'bg-indigo-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}>Kutu</button>
                           <button onClick={() => setTool('lasso')} className={`w-full py-2 rounded-lg font-semibold transition-colors ${tool === 'lasso' ? 'bg-indigo-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}>Kement</button>
                        </div>
                        <h3 className="font-semibold text-lg text-gray-300">Katmanlar (Arkadan Öne)</h3>
                        <div className="flex-grow space-y-2 overflow-y-auto pr-2 -mr-2">
                            {layers.map((layer, index) => (
                                <div key={layer.id} onClick={() => setActiveLayerId(layer.id)} className={`p-2 rounded-lg cursor-pointer transition-colors border-2 ${activeLayerId === layer.id ? 'bg-indigo-900/50 border-indigo-500' : 'bg-gray-800/70 border-gray-700 hover:border-gray-600'}`}>
                                    <div className="flex items-start gap-2">
                                        <textarea value={layer.prompt} onChange={(e) => updateLayerPrompt(layer.id, e.target.value)} placeholder={`Katman ${index + 1} için talimat...`} className="w-full h-20 p-2 text-sm bg-gray-900/50 border border-gray-600 rounded-md resize-none focus:ring-1 focus:ring-indigo-400" />
                                        <div className="flex flex-col gap-1">
                                            <button onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, 'up'); }} disabled={index === 0} className="p-1 rounded bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Katmanı yukarı taşı">&#9650;</button>
                                            <button onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, 'down'); }} disabled={index === layers.length - 1} className="p-1 rounded bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Katmanı aşağı taşı">&#9660;</button>
                                            <button onClick={(e) => { e.stopPropagation(); removeLayer(layer.id); }} className="p-1 rounded bg-red-800 hover:bg-red-700" aria-label="Katmanı sil">&times;</button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button onClick={addLayer} className="w-full py-2 rounded-lg font-semibold transition-colors bg-teal-600 hover:bg-teal-500">Yeni Katman Ekle</button>
                        <div className="flex-grow"></div>
                        <div className="flex justify-center gap-4">
                           <button onClick={onClose} disabled={isLoading} className="px-6 py-3 bg-gray-600 text-white font-bold rounded-lg hover:bg-gray-500 disabled:bg-gray-700 w-full">İptal</button>
                           <button onClick={handleSubmit} disabled={!isSubmittable} className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-500 disabled:bg-gray-500 disabled:cursor-not-allowed flex items-center justify-center space-x-2 w-full">
                              {isLoading ? (<><Loader /><span>Düzeltiliyor...</span></>) : 'Seçimi Düzelt'}
                           </button>
                       </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
