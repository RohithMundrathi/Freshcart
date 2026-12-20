import React from 'react';
import { Redirect } from 'expo-router';
import { ROUTES } from '../src/navigation/routes';

/** Design Check is a development tool: production builds redirect Home and the screen is stripped from the bundle. */
export default __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('../src/screens/DesignCheckScreen').default as React.ComponentType)
  : function DesignCheckDisabled() {
      return <Redirect href={ROUTES.home} />;
    };
