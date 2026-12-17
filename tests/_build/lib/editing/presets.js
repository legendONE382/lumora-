"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COLOR_PROFILES = exports.EDITING_PRESETS = void 0;
exports.getPresetConfig = getPresetConfig;
exports.getColorProfile = getColorProfile;
exports.EDITING_PRESETS = {
    "dark-cinematic-documentary": {
        id: "dark-cinematic-documentary",
        name: "Dark Cinematic Documentary",
        visualTreatment: "Low-key lighting, deep shadows, subtle film grain, muted but rich color grade",
        pacing: "slow",
        typography: "Serif-ish bold titles, elegant spacing, white/cream text with controlled outline",
        transitions: "Slow cross-dissolves and fades, minimal flash",
        audioStyle: "Ambient bed, cinematic music, subtle impacts, restrained SFX",
        colorProfile: "cinematic-dark",
        fontSize: 30,
        transitionDuration: 0.5,
        targetShotDuration: 4.0,
        shotCountRange: [6, 9],
    },
    "premium-saas-product": {
        id: "premium-saas-product",
        name: "Premium SaaS/Product Advertisement",
        visualTreatment: "Clean product-first look, high contrast, brand accent color, sharp UI callouts",
        pacing: "moderate",
        typography: "Sans-serif bold headlines, feature labels, clean CTA buttons",
        transitions: "Quick cuts with subtle directional slides and fades",
        audioStyle: "Energetic corporate music, UI whooshes, narration ducking",
        colorProfile: "premium-commercial",
        fontSize: 32,
        transitionDuration: 0.3,
        targetShotDuration: 3.0,
        shotCountRange: [8, 11],
    },
    "high-energy-motivational": {
        id: "high-energy-motivational",
        name: "High-Energy Motivational",
        visualTreatment: "Fast cuts, saturated colors, motion blur, kinetic typography, bold highlights",
        pacing: "energetic",
        typography: "Large kinetic type, word-level pop, high-contrast highlight boxes",
        transitions: "Fast whip/zoom cuts, flash transitions, quick fades",
        audioStyle: "Upbeat energetic music, prominent whooshes, impacts, strong ducking",
        colorProfile: "energetic-social",
        fontSize: 36,
        transitionDuration: 0.2,
        targetShotDuration: 2.5,
        shotCountRange: [10, 14],
    },
    "luxury-commercial": {
        id: "luxury-commercial",
        name: "Luxury Commercial",
        visualTreatment: "Elegant slow motion, warm highlights, gold/cream accents, soft depth",
        pacing: "slow",
        typography: "Refined serif titles, generous spacing, subtle fade-in",
        transitions: "Slow fades, gentle wipes, light leaks",
        audioStyle: "Luxury orchestral/ambient bed, soft impacts, minimal SFX",
        colorProfile: "cinematic-dark",
        fontSize: 28,
        transitionDuration: 0.6,
        targetShotDuration: 4.5,
        shotCountRange: [5, 8],
    },
    "modern-explainer": {
        id: "modern-explainer",
        name: "Modern Explainer",
        visualTreatment: "Bright product focus, clean backgrounds, animated feature callouts, progress indicators",
        pacing: "moderate",
        typography: "Geometric sans-serif, highlighted keywords, callout cards",
        transitions: "Clean cuts, slide-ins, soft fades",
        audioStyle: "Bright corporate/ambient bed, UI clicks, clear narration ducking",
        colorProfile: "bright-modern-product",
        fontSize: 30,
        transitionDuration: 0.25,
        targetShotDuration: 3.0,
        shotCountRange: [7, 10],
    },
};
function getPresetConfig(preset) {
    const id = (preset || "premium-saas-product");
    return exports.EDITING_PRESETS[id] ?? exports.EDITING_PRESETS["premium-saas-product"];
}
exports.COLOR_PROFILES = {
    "cinematic-dark": {
        eq: "contrast=1.15:brightness=-0.05:saturation=0.9",
        description: "Low-key, deep shadows, muted rich grade",
    },
    "natural-documentary": {
        eq: "contrast=1.05:brightness=0:saturation=1.0",
        description: "Natural exposure, balanced color",
    },
    "premium-commercial": {
        eq: "contrast=1.2:brightness=0.02:saturation=1.05",
        description: "Sharp commercial look, brand contrast",
    },
    "bright-modern-product": {
        eq: "contrast=1.1:brightness=0.05:saturation=1.1",
        description: "Bright product-focused, high clarity",
    },
    "energetic-social": {
        eq: "contrast=1.25:brightness=0:saturation=1.15",
        description: "Saturated, energetic social look",
    },
};
function getColorProfile(profile) {
    return exports.COLOR_PROFILES[profile ?? "premium-commercial"] ?? exports.COLOR_PROFILES["premium-commercial"];
}
