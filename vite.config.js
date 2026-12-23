import react from '@vitejs/plugin-react'
export default {
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          library: ['./src/collection.json', './src/meta.json', './src/samples.json', './src/harmonyData.json'],
          react: ['react', 'react-dom/client'],
        },
      },
    },
  },
}
