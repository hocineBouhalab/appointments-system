module.exports = {
  apps: [
    {
      name: "nexus-backend",
      script: "dist/server.js",
      instances: 1, // Or "max" for cluster mode
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
