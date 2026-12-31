import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { sharedModelTextures } from "./scripts/shared-model-textures.js";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

// Build organized page sources and keep the original public URLs as redirects.
export default defineConfig({
  plugins: [sharedModelTextures()],
  build: {
    rollupOptions: {
      input: {
        index: `${projectRoot}/index.html`,
        homepage: `${projectRoot}/homepage.html`,
        bau: `${projectRoot}/bau.html`,
        oranInfo: `${projectRoot}/oran-info.html`,
        papauInfo: `${projectRoot}/papau-info.html`,
        landingPage: `${projectRoot}/pages/landing/index.html`,
        homePage: `${projectRoot}/pages/home/index.html`,
        aboutPage: `${projectRoot}/pages/about/index.html`,
        bauPage: `${projectRoot}/pages/bau/index.html`,
        oranInformation: `${projectRoot}/pages/information/oran/index.html`,
        papauInformation: `${projectRoot}/pages/information/papau/index.html`,
        padawanInformation: `${projectRoot}/pages/information/padawan/index.html`,
        serianInformation: `${projectRoot}/pages/information/serian/index.html`,
        oranSimulation: `${projectRoot}/simulation/ui/oran/index.html`,
        papauSimulation: `${projectRoot}/simulation/ui/papau/index.html`,
        padawanSimulation: `${projectRoot}/simulation/ui/padawan/index.html`,
        serianSimulation: `${projectRoot}/simulation/ui/serian/index.html`,
        legacyOranSimulation: `${projectRoot}/simulation/ui/oran-simulation.html`,
        legacyPapauSimulation: `${projectRoot}/simulation/ui/papau-simulation.html`,
        legacyPadawanSimulation: `${projectRoot}/simulation/ui/padawan-simulation.html`,
        legacySerianSimulation: `${projectRoot}/simulation/ui/serian-simulation.html`
      },
      output: {
        manualChunks: {
          three: ["three"]
        }
      }
    }
  }
});
