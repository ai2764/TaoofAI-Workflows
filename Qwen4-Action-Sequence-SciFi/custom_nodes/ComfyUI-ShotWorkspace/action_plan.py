"""Reviewed action plans; independent of models, media decoding and UI."""
import re

def authoring_mode(source):
    if 'authoring_mode' in source:
        mode = source['authoring_mode']
        if mode not in ('shot_description', 'action_sequence'):
            raise ValueError('Choose a valid description mode: shot_description or action_sequence.')
        return mode
    # Preserve saved projects made before the explicit two-mode interface.
    return 'action_sequence' if source.get('action_plan_required') or source.get('action_plan') is not None else 'shot_description'

def validate_plan(value, require_actors=False):
    if not isinstance(value, dict) or set(value) != {'starting_state', 'beats', 'ending_state'}:
        raise ValueError('Return starting_state, beats and ending_state.')
    if any(not isinstance(value[k], str) or not value[k].strip() for k in ('starting_state','ending_state')):
        raise ValueError('Fill the starting and ending state.')
    beats = value['beats']
    if not isinstance(beats, list) or not 1 <= len(beats) <= 12 or any(not isinstance(b,str) or not b.strip() for b in beats):
        raise ValueError('Provide 1–12 nonempty action beats.')
    if require_actors and any(not re.match(r'^[^:：\n]{1,60}[:：]\s*\S', b.strip()) for b in beats):
        raise ValueError('Start every action with a character name and colon: Character: action.')
    return {k: list(value[k]) if k == 'beats' else value[k] for k in ('starting_state','beats','ending_state')}

def plan_confirmed(source, inputs):
    if authoring_mode(source) == 'shot_description':
        return True
    if not inputs.get('action_plan'):
        return False
    return source.get('action_plan_basis') == inputs
