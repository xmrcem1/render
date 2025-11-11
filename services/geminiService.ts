import { GoogleGenAI, Modality, Part, GenerateContentParameters } from "@google/genai";
import { StylePreset } from '../components/StylePresetSelector';

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = (error) => reject(error);
    });
};

export const renderImageWithStyle = async (
    imageFile: File, 
    prompt: string,
    styleFile: File | null = null,
    stylePreset: StylePreset | null = null,
    isVariation: boolean = false,
    isEditing: boolean = false
): Promise<string> => {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const contentImageBase64 = await fileToBase64(imageFile);

    const parts: Part[] = [
        {
            inlineData: {
                data: contentImageBase64,
                mimeType: imageFile.type,
            },
        },
    ];

    const userPrompt = prompt || '';

    const config: GenerateContentParameters['config'] = {
        responseModalities: [Modality.IMAGE],
    };

    if (isEditing) {
        config.systemInstruction = "You are an AI image editing expert performing an inpainting task. The user has provided an image with a solid pink area to be modified. This pink area represents multiple conceptual surfaces which the user has defined as 'layers'. Your task is to re-render the ENTIRE pink area based on the user's composite prompt, which describes each layer and its depth order (from furthest/background to closest/foreground). You must interpret these layers and their order to create a cohesive result that blends seamlessly with the surrounding image, respecting the existing perspective, lighting, and depth. Do not alter any part of the image outside the pink mask.";
        parts.push({ text: `Composite instructions for the masked area:\n"${userPrompt}"` });
    } else {
        let systemInstruction = "You are an AI image rendering expert. Re-render the user's input image according to the provided style and instructions. Crucially, you must preserve the original image's geometry, depth, and the spatial relationships of its objects. Your goal is to change the style, materials, and lighting, not the underlying 3D structure.";
        
        if (isVariation) {
            systemInstruction += ' Generate a new image that is a slight variation of the provided image. Maintain the same overall style, composition, and subject, but introduce small, creative differences.';
        } else if (stylePreset) {
            switch (stylePreset) {
                case 'realistic':
                    systemInstruction += ' Render in a photorealistic style. Pay close attention to lighting, shadows, textures, and materials to make it look like a high-resolution photograph. 8k, ultra-detailed.';
                    break;
                case 'sketch':
                    systemInstruction += ' Transform the image into a detailed, hand-drawn pencil sketch style. Emphasize outlines, cross-hatching, shading, and texture. The result should look like it was drawn on paper.';
                    break;
                case 'abstract':
                    systemInstruction += ' Reinterpret the image in an abstract style. Deconstruct the forms, use bold colors, and focus on composition and emotion rather than literal representation.';
                    break;
                case 'materialistic':
                    systemInstruction += ' Re-render the image with a strong focus on the materials. Exaggerate the textures, reflections, and properties of the surfaces (e.g., raw concrete, brushed metal, rough wood, clear glass). This is a material study.';
                    break;
            }
        } else if (styleFile) {
            const styleImageBase64 = await fileToBase64(styleFile);
            parts.push({
                inlineData: {
                    data: styleImageBase64,
                    mimeType: styleFile.type,
                },
            });
            systemInstruction += ' Re-render the first image using the artistic style, color palette, and texture from the second image. Strictly adhere to the style reference.';
        }
        
        parts.push({ text: userPrompt || 'Generate the image according to the instructions and reference images.' });
        config.systemInstruction = systemInstruction;
    }

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts },
        config,
    });
    
    if (!response || !response.candidates || response.candidates.length === 0) {
        console.error("Invalid API response structure. Full response:", JSON.stringify(response, null, 2));
        throw new Error('API yanıtı geçersiz veya boş.');
    }
    
    const firstCandidate = response.candidates[0];
    
    const finishReason = firstCandidate.finishReason;
    if (finishReason && finishReason !== 'STOP') {
        let errorMessage = `Görsel oluşturulamadı. Sebep: ${finishReason}`;
        if (finishReason === 'NO_IMAGE') {
            errorMessage = 'Yapay zeka, verilen talimatlarla bir görsel oluşturamadı. Lütfen promptunuzu veya referans görselinizi değiştirmeyi deneyin.';
        } else if (finishReason === 'SAFETY') {
            errorMessage = 'İsteğiniz güvenlik politikalarını ihlal ettiği için görsel oluşturulamadı.';
        }
        if (firstCandidate.safetyRatings) {
            console.error("Safety ratings:", firstCandidate.safetyRatings);
        }
        throw new Error(errorMessage);
    }
    
    if (!firstCandidate.content || !firstCandidate.content.parts || firstCandidate.content.parts.length === 0) {
        console.error("API response candidate has no content parts. Full response:", JSON.stringify(response, null, 2));
        throw new Error('API yanıtında içerik bulunamadı.');
    }

    const imagePart = firstCandidate.content.parts.find(
        (part) => 'inlineData' in part && part.inlineData?.mimeType?.startsWith('image/')
    );

    if (imagePart && 'inlineData' in imagePart && imagePart.inlineData?.data && imagePart.inlineData.mimeType) {
        const base64ImageBytes = imagePart.inlineData.data;
        const mimeType = imagePart.inlineData.mimeType;
        return `data:${mimeType};base64,${base64ImageBytes}`;
    }
    
    console.error("Failed to find valid image data in API response. Full response:", JSON.stringify(response, null, 2));
    throw new Error('API yanıtından görsel verisi alınamadı.');
};
