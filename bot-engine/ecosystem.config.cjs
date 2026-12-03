module.exports = {
  apps: [
    {
      name: "quant50-engine",
      script: "./src/index.js",
      cwd: __dirname,
      autorestart: true,
      max_memory_restart: "300M",
      watch: false,
      time: true,
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
