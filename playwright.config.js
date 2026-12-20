import { defineConfig, devices } from '@playwright/test';

// Kiểm thử chạy trên bản build (dist) giống hệt bản đăng lên GitHub Pages.
export default defineConfig({
    testDir: 'tests',
    timeout: 60000,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [ [ 'github' ], [ 'html', { open: 'never' } ] ] : 'list',
    use: {
        baseURL: 'http://127.0.0.1:4173',
        viewport: { width: 1024, height: 768 },
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure'
    },
    projects: [
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome'],
                // Trên máy cá nhân có thể dùng Edge/Chrome sẵn có: PW_CHANNEL=msedge
                channel: process.env.PW_CHANNEL || undefined,
                launchOptions: { args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] }
            }
        }
    ],
    webServer: {
        command: 'npm run preview -- --host 127.0.0.1',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: !process.env.CI,
        timeout: 60000
    }
});
