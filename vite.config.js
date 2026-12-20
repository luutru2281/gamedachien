import { defineConfig } from 'vite';

// base './' để game chạy được ở https://<user>.github.io/gamedachien/
export default defineConfig({
    base: './',
    build: {
        chunkSizeWarningLimit: 2000
    }
});
