/// <reference types="vite/client" />

declare module "*.png" {
  const src: string;
  export default src;
}

declare module "*.png?v=6" {
  const src: string;
  export default src;
}
