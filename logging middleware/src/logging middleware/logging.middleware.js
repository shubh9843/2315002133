import axios from 'axios';

export const Stack = Object.freeze({
  BACKEND: 'backend',
  FRONTEND: 'frontend',
});

export const Level = Object.freeze({
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  FATAL: 'fatal',
});

export const Package = Object.freeze({
  CACHE: 'cache',
  CONTROLLER: 'controller',
  CRON_JOB: 'cron_job',
  DB: 'db',
  DOMAIN: 'domain',
  HANDLER: 'handler',
  REPOSITORY: 'repository',
  ROUTE: 'route',
  SERVICE: 'service',
  AUTH: 'auth',
  CONFIG: 'config',
  MIDDLEWARE: 'middleware',
  UTILS: 'utils',
});

const isValidEnumValue = (enumObject, value) => Object.values(enumObject).includes(value);

export const sendLog = async (stack, level, pkg, message) => {
  if (!isValidEnumValue(Stack, stack)) {
    throw new TypeError(`Invalid stack value: ${stack}`);
  }

  if (!isValidEnumValue(Level, level)) {
    throw new TypeError(`Invalid level value: ${level}`);
  }

  if (!isValidEnumValue(Package, pkg)) {
    throw new TypeError(`Invalid package value: ${pkg}`);
  }

  try {
    const body = {
      stack,
      level,
      package: pkg,
      message,
    };

    await axios.post('http://4.224.186.213/evaluation-service/logs', body);
  } catch (error) {
    console.error('Error sending log:', error.message);
  }
};
