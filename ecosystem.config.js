module.exports = {
  apps: [
    {
      name: "ai_docusign_clone",
      cwd: "/root/ai_docusign_clone",
      script: "node_modules/next/dist/bin/next",
      args: "start",
      env: {
        NODE_ENV: "production",
        NEXTAUTH_URL: "https://doc.synergytech.cloud",
        NEXTAUTH_SECRET: "Dx5RAmct4m5RDIuUIbO6zqiXAWNGkNUBraZqQAFAxQk=",
        DATABASE_URL: "postgresql://docuser:FullAdmin12!!@localhost:5432/docsign?schema=public",
        LOCAL_STORAGE_PATH: "/root/ai_docusign_clone/uploads",
        STORAGE_MODE: "hybrid",
        ENABLE_S3_BACKUP: "false",
      }
    }
  ]
};
