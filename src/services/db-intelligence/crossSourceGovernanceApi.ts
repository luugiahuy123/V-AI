import { httpClient } from '@/lib/axios';
import type {
  CanonicalEntityItem,
  CrossSourceRelationshipItem,
  SourceEntityMappingItem,
  UnitConversionItem,
} from './types';

export const crossSourceGovernanceApi = {
  // ===== PHASE 11.8 — CROSS-DATABASE INTELLIGENCE GOVERNANCE =====
  async listCanonicalEntities(params?: { entityType?: string; companyCode?: string }): Promise<CanonicalEntityItem[]> {
    const { data } = await httpClient.get('/db-intelligence/cross-source/canonical-entities', { params });
    return data;
  },
  async createCanonicalEntity(payload: {
    entityType: string;
    canonicalCode: string;
    canonicalName: string;
    companyCode?: string;
    standardUnitOfMeasure?: string;
    description?: string;
  }): Promise<CanonicalEntityItem> {
    const { data } = await httpClient.post('/db-intelligence/cross-source/canonical-entities', payload);
    return data;
  },
  async listSourceEntityMappings(params?: { approvalStatus?: string }): Promise<SourceEntityMappingItem[]> {
    const { data } = await httpClient.get('/db-intelligence/cross-source/mappings', { params });
    return data;
  },
  async createSourceEntityMapping(payload: {
    canonicalEntityId: string;
    dataSourceId: string;
    companyCode?: string;
    sourceEntityCode: string;
    sourceLocalId?: string;
    sourceDisplayName?: string;
    mappingMethod?: string;
    cardinality?: string;
    effectiveFrom?: string;
    effectiveTo?: string;
  }): Promise<SourceEntityMappingItem> {
    const { data } = await httpClient.post('/db-intelligence/cross-source/mappings', payload);
    return data;
  },
  async reviewSourceEntityMapping(mappingId: string, decision: 'Approve' | 'Revoke', reviewNotes?: string): Promise<SourceEntityMappingItem> {
    const { data } = await httpClient.post(`/db-intelligence/cross-source/mappings/${mappingId}/review`, { decision, reviewNotes });
    return data;
  },
  async listCrossSourceRelationships(params?: { approvalStatus?: string }): Promise<CrossSourceRelationshipItem[]> {
    const { data } = await httpClient.get('/db-intelligence/cross-source/relationships', { params });
    return data;
  },
  async createCrossSourceRelationship(payload: {
    relationshipCode: string;
    relationshipName: string;
    sourceDatasetId: string;
    targetDatasetId: string;
    canonicalEntityType?: string;
    sourceKeyColumn: string;
    targetKeyColumn: string;
    compositeScopeColumns?: string[];
    cardinality?: string;
    grainCompatibilityRule?: string;
    unitConversionPolicy?: string;
    missingMatchPolicy?: string;
    maxAllowedFreshnessLagHours?: number;
  }): Promise<CrossSourceRelationshipItem> {
    const { data } = await httpClient.post('/db-intelligence/cross-source/relationships', payload);
    return data;
  },
  async reviewCrossSourceRelationship(relationshipId: string, decision: 'Approve' | 'Revoke', reviewNotes?: string): Promise<CrossSourceRelationshipItem> {
    const { data } = await httpClient.post(`/db-intelligence/cross-source/relationships/${relationshipId}/review`, { decision, reviewNotes });
    return data;
  },
  async listUnitConversions(): Promise<UnitConversionItem[]> {
    const { data } = await httpClient.get('/db-intelligence/cross-source/unit-conversions');
    return data;
  },
  async createUnitConversion(payload: {
    canonicalEntityId?: string | null;
    fromUnit: string;
    toUnit: string;
    conversionFactor: number;
    precisionDecimals?: number;
    effectiveFrom?: string;
    effectiveTo?: string;
  }): Promise<UnitConversionItem> {
    const { data } = await httpClient.post('/db-intelligence/cross-source/unit-conversions', payload);
    return data;
  },
  async reviewUnitConversion(conversionId: string, decision: 'Approve' | 'Revoke'): Promise<UnitConversionItem> {
    const { data } = await httpClient.post(`/db-intelligence/cross-source/unit-conversions/${conversionId}/review`, { decision });
    return data;
  },
};
