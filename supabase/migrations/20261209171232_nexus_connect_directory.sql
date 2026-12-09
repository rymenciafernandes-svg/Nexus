do $migration$
declare definition text := pg_get_functiondef('nexus_space.engine(uuid,uuid,text,jsonb)'::regprocedure);
begin
  execute replace(definition,
    'select id,name,provider,sender,recipient from nexus_space.connections',
    'select cn.id,cn.name,cn.provider,cn.sender,cn.recipient from nexus_space.connections cn');
end $migration$;
