export const INFRASTRUCTURE_PROVIDER = Symbol('INFRASTRUCTURE_PROVIDER');

export interface DeployContainerInput {
    appId: number;
    appName: string;
    deploymentId: number;
    imageTag: string;
    containerPort: number;
    env: Record <string, string>;
}

export interface DeployContainerResult {
    containerId: string;
    logs: string;
}

export interface InfrastructureProvider{
    deploy (input: DeployContainerInput): Promise <DeployContainerResult>;
    stopPreviousContainers(appName:string, KeepContainerId: string): Promise<void>;
}