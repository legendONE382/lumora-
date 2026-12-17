"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DATA_DIR = void 0;
exports.getServerProject = getServerProject;
exports.saveServerProject = saveServerProject;
exports.deleteServerProject = deleteServerProject;
exports.getAllServerProjects = getAllServerProjects;
exports.updateServerProjectStatus = updateServerProjectStatus;
exports.getServerProjectVideoUrl = getServerProjectVideoUrl;
exports.updateServerProjectVideoUrl = updateServerProjectVideoUrl;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const DATA_DIR = process.env.LUMORA_DATA_DIR
    ? node_path_1.default.resolve(process.env.LUMORA_DATA_DIR)
    : node_path_1.default.join(process.cwd(), "tmp");
exports.DATA_DIR = DATA_DIR;
const serverStoreFile = node_path_1.default.join(DATA_DIR, "server-store.json");
const serverStore = new Map();
function loadServerStore() {
    try {
        if (!node_fs_1.default.existsSync(DATA_DIR)) {
            node_fs_1.default.mkdirSync(DATA_DIR, { recursive: true });
        }
        if (node_fs_1.default.existsSync(serverStoreFile)) {
            const raw = node_fs_1.default.readFileSync(serverStoreFile, "utf-8");
            const projects = JSON.parse(raw);
            projects.forEach((p) => {
                if (p.status === "rendering") {
                    console.warn("[server-store] resetting stale rendering state for project", p.id);
                    p.status = "error";
                    p.error = "Rendering was interrupted (server restarted). Please retry.";
                }
                serverStore.set(p.id, p);
            });
            console.log("[server-store] loaded", serverStore.size, "projects from", serverStoreFile);
        }
    }
    catch (error) {
        console.error("[server-store] failed to load:", error);
    }
}
function persistServerStore() {
    try {
        if (!node_fs_1.default.existsSync(DATA_DIR)) {
            node_fs_1.default.mkdirSync(DATA_DIR, { recursive: true });
        }
        const payload = JSON.stringify(Array.from(serverStore.values()));
        node_fs_1.default.writeFileSync(serverStoreFile, payload, "utf-8");
    }
    catch (error) {
        console.error("[server-store] failed to persist:", error);
        throw error;
    }
}
loadServerStore();
function getServerProject(id, userId) {
    const project = serverStore.get(id);
    if (!project)
        return undefined;
    if (userId && project.userId !== userId)
        return undefined;
    return project;
}
function saveServerProject(project) {
    serverStore.set(project.id, { ...project, updatedAt: new Date().toISOString() });
    persistServerStore();
}
function deleteServerProject(id, userId) {
    const project = serverStore.get(id);
    if (!project)
        return false;
    if (userId && project.userId !== userId)
        return false;
    serverStore.delete(id);
    persistServerStore();
    return true;
}
function getAllServerProjects(userId) {
    const projects = Array.from(serverStore.values());
    if (!userId)
        return projects;
    return projects.filter((p) => p.userId === userId);
}
function updateServerProjectStatus(id, status, error, userId) {
    const project = serverStore.get(id);
    if (!project) {
        console.warn("[server-store] updateProjectStatus: project not found:", id);
        return false;
    }
    if (userId && project.userId !== userId) {
        console.warn("[server-store] updateProjectStatus: user mismatch for project:", id);
        return false;
    }
    project.status = status;
    if (error)
        project.error = error;
    project.updatedAt = new Date().toISOString();
    serverStore.set(id, project);
    persistServerStore();
    return true;
}
function getServerProjectVideoUrl(id, userId) {
    const project = getServerProject(id, userId);
    if (!project)
        return undefined;
    if (project.videoUrl) {
        if (project.videoUrl.startsWith("/api/video/"))
            return project.videoUrl;
        if (!project.videoUrl.startsWith("blob:"))
            return project.videoUrl;
    }
    if (project.videoPath)
        return `/api/video/${id}`;
    return undefined;
}
function updateServerProjectVideoUrl(id, videoUrl, userId) {
    const project = getServerProject(id, userId);
    if (!project) {
        console.warn("[server-store] updateProjectVideoUrl: project not found:", id);
        return false;
    }
    project.videoUrl = videoUrl;
    project.status = "completed";
    project.updatedAt = new Date().toISOString();
    serverStore.set(id, project);
    persistServerStore();
    return true;
}
