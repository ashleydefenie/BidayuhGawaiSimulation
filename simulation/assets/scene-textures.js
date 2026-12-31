import * as THREE from "three";

// GLTFLoader clones textures for different UV transforms. Keep those clones
// together until the original image can replace the preview on each one.
class PreviewTexture extends THREE.Texture {
  clone() {
    const copy = super.clone();
    copy.variants = this.variants;
    this.variants?.add(copy);
    return copy;
  }
}

export class SceneTextures {
  constructor(loader = new THREE.TextureLoader()) {
    this.loader = loader;
    this.images = new Map();
    this.pending = new Map();
    this.starting = true;
  }

  async loadAsync(url) {
    if (!this.images.has(url)) {
      const preview = this.starting && (url.endsWith("_1k.jpg") || url.includes("/models/shared/"));
      const image = preview ? this.loadPreview(url) : this.loader.loadAsync(url);
      this.images.set(url, image.catch(error => {
        this.images.delete(url);
        throw error;
      }));
    }
    return (await this.images.get(url)).clone();
  }

  async loadPreview(url) {
    const preview = await this.loader.loadAsync(url + ".preview.webp").catch(() => null);
    if (!preview) return this.loader.loadAsync(url);
    const texture = new PreviewTexture().copy(preview);
    texture.variants = new Set([texture]);
    this.pending.set(url, texture.variants);
    return texture;
  }

  async refine(isDisposed) {
    this.starting = false;
    const queue = [...this.pending];
    this.pending.clear();
    const worker = async () => {
      while (queue.length && !isDisposed()) {
        const [url, variants] = queue.shift();
        try {
          const full = await this.loader.loadAsync(url);
          if (isDisposed()) return;
          // WebGL texture storage has fixed dimensions. Release the old
          // allocation before uploading the larger image with the same UVs.
          for (const texture of variants) {
            texture.dispose();
            texture.source = full.source;
            texture.needsUpdate = true;
          }
        } catch (error) {
          console.warn("Using the preview texture for", url, error);
        } finally {
          for (const texture of variants) delete texture.variants;
          variants.clear();
        }
      }
    };
    await Promise.all([worker(), worker()]);
  }
}
