import { analyticsAndReasoningApi } from './db-intelligence/analyticsAndReasoningApi';
import { crossSourceGovernanceApi } from './db-intelligence/crossSourceGovernanceApi';
import { dataSourcesApi } from './db-intelligence/dataSourcesApi';
import { knowledgeDiscoveryApi } from './db-intelligence/knowledgeDiscoveryApi';
import { schemaAndDictionaryApi } from './db-intelligence/schemaAndDictionaryApi';
import { semanticAndGovernanceApi } from './db-intelligence/semanticAndGovernanceApi';

export * from './db-intelligence/types';

export const dbIntelligenceService = {
  ...dataSourcesApi,
  ...schemaAndDictionaryApi,
  ...knowledgeDiscoveryApi,
  ...semanticAndGovernanceApi,
  ...analyticsAndReasoningApi,
  ...crossSourceGovernanceApi,
};
