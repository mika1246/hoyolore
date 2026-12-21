import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'tests',testMatch:'*.spec.ts',workers:1,use:{baseURL:'http://localhost:3100',headless:true},webServer:{command:'npm run start:render -- --port 3100',url:'http://localhost:3100',reuseExistingServer:false,timeout:30000}});
