import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins:[react()],
  server:{allowedHosts:['terminal.local']},
  build:{
    outDir:'dist',
    manifest:true,
    rollupOptions:{output:{
      manualChunks(id){
        if(id.includes('/node_modules/'))return 'vendor';
        // Keep the shared numerical engine cacheable across UI changes.
        if(id.includes('/src/quant/'))return 'quant';
      },
    }},
  },
});
