export const publicClientMigration = {
  migrateProviderClients: async () => {
    return {
      linkedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      hasMorePossible: false,
    };
  },
};

export default publicClientMigration;
